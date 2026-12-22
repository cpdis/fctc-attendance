// The trail, litter, grass, reeds and water.
import * as THREE from 'three'
import {BRIDGE, HALF, SIZE, canopy, clamp, data, floor, grass, height, lawn, lerp, noise, onDeck, pathDistance, paving, random, reeds, smooth, tall, trail, wet} from './world.js'
import {CORNER, FINISH, PIXEL, material, OUT, U} from './light.js'
import {geometry} from './forest.js'
import {Mesh} from './grow.js'

/** One square of bark litter, 2.6 m wide, painted once: strips of paperbark and gum leaves lying over the litter photograph. */
const FLOOR = 2.6
export function floorTexture(photo, size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', {willReadFrequently: true}), R = random(61), m = size / FLOOR, times = 2
  for (let j = 0; j < times; j++) for (let i = 0; i < times; i++) g.drawImage(photo, i * size / times, j * size / times, size / times, size / times)
  const im = g.getImageData(0, 0, size, size), d = im.data; for (let k = 0; k < d.length; k += 4) { let q = [0, 1, 2].map(i => (d[k + i] / 255) ** 2); const l = (q[0] + q[1] + q[2]) / 3; q = q.map((v, i) => (l + (v - l) * .8) * [2.45, 2.7, 3][i] * .82); for (let i = 0; i < 3; i++) d[k + i] = Math.min(255, Math.sqrt(q[i]) * 255) } g.putImageData(im, 0, 0)
  const css = (q, k = 1, a = 1) => `rgba(${q.map(v => Math.round(Math.min(1, Math.sqrt(Math.max(0, v * k))) * 255)).join()},${a})`, mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))
  const strip = (x, y, a, L, W, bend, col, papery) => { // tapered and curled, darker beneath
    const wrap = Math.max(L, W) + 6; for (const ox of [0, size]) for (const oy of [0, size]) {
      const X = x - ox * Math.sign(x - size / 2) * 1, Y = y - oy * Math.sign(y - size / 2) * 1; if (X < -wrap || Y < -wrap || X > size + wrap || Y > size + wrap) continue
      g.save(); g.translate(X, Y); g.rotate(a); const path = o => { g.beginPath(); g.moveTo(-L / 2, o); g.quadraticCurveTo(0, bend - W + o, L / 2, o); g.quadraticCurveTo(0, bend + W + o, -L / 2, o); g.closePath() }
      g.fillStyle = 'rgba(12,9,6,.42)'; path(W * .35 + 1.4); g.fill(); g.fillStyle = css(col); path(0); g.fill()
      g.strokeStyle = css(col, papery ? 1.35 : 1.7, .55); g.lineWidth = Math.max(.7, W * .22); g.beginPath(); g.moveTo(-L * .42, -W * .1); g.quadraticCurveTo(0, bend - W * .45, L * .42, -W * .1); g.stroke()
      g.restore()
    }
  }
  for (let i = 0; i < 1500; i++) { const old = R() < .55, t = R(); if (old) strip(R() * size, R() * size, R() * 6.283, m * (.05 + R() * R() * .22), m * (.006 + R() * .012), (R() - .5) * m * .04, mix3([.26, .22, .17], [.50, .45, .38], t), true); else strip(R() * size, R() * size, R() * 6.283, m * (.05 + R() * .08), m * (.004 + R() * .005), (R() - .5) * m * .03, mix3([.13, .085, .055], [.32, .23, .15], t), false) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t
}
/** The crushed limestone of the trail: a coarse and a fine copy of the same photograph laid together. */
export function trackTexture(photo, size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), N = 4; g.drawImage(photo, 0, 0, size, size); g.globalAlpha = .45; g.translate(size * .3, size * .3)
  for (let j = -2; j < N; j++) for (let i = -2; i < N; i++) { g.save(); g.translate(i * size / N, j * size / N); g.transform(0, 1, 1, 0, 0, 0); g.drawImage(photo, 0, 0, size / N, size / N); g.restore() }
  const im = c.getContext('2d').getImageData(0, 0, size, size), d = im.data; for (let k = 0; k < d.length; k += 4) { const q = [0, 1, 2].map(i => (d[k + i] / 255) ** 2), l = (q[0] + q[1] + q[2]) * .33; for (let i = 0; i < 3; i++) d[k + i] = Math.sqrt(lerp(l, q[i], .55)) * 255 } g.putImageData(im, 0, 0)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t
}
function groundMaterial(tex) {
  const u = {sand: {value: tex.track}, sand_n: {value: tex.sand_n}, floor_: {value: tex.floor}, litter_n: {value: tex.litter_n}, grass: {value: tex.grass}}
  return material({
    uniforms: u,
    lit: true, vertex: `out vec3 vP,vN;${CORNER}void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normal;corner(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragment: /* glsl */`in vec3 vP,vN;${PIXEL}uniform sampler2D sand,sand_n,floor_,litter_n,grass;
    vec3 sq(vec3 c){return c*c;}
    void main(){if(vP.y<clipY)discard;
      vec2 p=vP.xz;float l=length(vP-cameraPosition),near=smoothstep(26.,5.,l);
      vec4 cov=texture(tCover,mapUV(vP));float d=texture(tPlace,mapUV(vP)).r*12.75;
      vec4 N=texture(tNoise,p*.10625),M=texture(tNoise,p*.0287+.37);float n=N.r,n2=texture(tNoise,p*.394).g,big=M.a;
      float edge=d+(n-.5)*.62+(n2-.5)*.22,path=smoothstep(1.42,1.02,edge);if(vP.x<deck.x-.35&&vP.x>deck.y+.35&&abs(vP.z-deck.z)<2.2)path=0.;
      // What people have laid or planted: mown grass, reeds, and paving with a kerb.
      vec4 K=texture(tKind,mapUV(vP));float lawn=K.r,bed=(K.g*255.-128.)/8.,pv=K.b*7.96875-4.,laid=smoothstep(.05,-.05,pv+(n2-.5)*.06);path*=(1.-laid)*(1.-lawn);
      float worn=smoothstep(1.05,.25,abs(d-.12)+(n-.5)*.5);
      // Two wheel-wide lines are worn paler by feet and bikes. Litter collects between and beside them.
      vec3 s=sq(texture(sand,p*.41).rgb)*mix(vec3(.90,.80,.70),vec3(1.22,1.18,1.06),worn)*(.82+.36*big);
      // The painted litter is laid twice, turned, so its repeat does not show.
      vec2 q=mat2(.79,.61,-.61,.79)*p*.71;vec3 lit=sq(mix(texture(floor_,p/2.6).rgb,texture(floor_,q/2.6+.31).rgb,smoothstep(.40,.60,M.r)));lit=mix(lit,lit*vec3(1.08,.96,.86),big)*(.67+.73*n);
      vec3 g=sq(texture(grass,p*.55).rgb)*mix(vec3(.42,.50,.42),vec3(.66,.72,.50),n);
      if(lawn>0.)g=mix(g,sq(texture(grass,p*.83).rgb)*mix(vec3(.62,.80,.46),vec3(1.02,1.10,.62),clamp(n*.55+big*.6,0.,1.))*(.72+.56*n2),lawn);
      float fall=smoothstep(.62,.80,N.b*.55+M.g*.55)*.55;
      vec3 a=mix(mix(lit,g*.8,max(smoothstep(.25,.75,cov.r+(n2-.5)*.45),lawn)),mix(s,lit,fall*(1.-worn*.75)),path);
      float mud=cov.g*(1.-path);a=mix(a,vec3(.055,.044,.032)*(.7+.6*n2),mud*.85);
      a*=1.-.62*cov.b*(1.-path*.6);
      // Open, sandy land dries off in patches as summer comes, and where it is steep the sand slides through.
      if(bare>0.){float high=smoothstep(1.,3.,vP.y)*bare*(1.-lawn),steep=smoothstep(.90,.74,normalize(vN).y+(n-.5)*.12),t=M.r*.55+n*.3+N.g*.15;vec3 grit=vec3(dot(s,vec3(.33)))*vec3(1.30,1.08,.76)*1.15;
        vec3 straw_=dot(lit,vec3(.33))*vec3(1.75,1.42,.80)*(.75+.5*n2);a=mix(a,straw_,high*(1.-path)*(1.-cov.b*.6)*smoothstep(.30,.62,big*.5+N.r*.25+M.g*.25)*.85);
        a=mix(a,grit*mix(.72,1.,n2),high*max(path,smoothstep(.50,.66,t+steep*.10)*(.35+.55*steep)));}
      a=mix(a,vec3(.050,.045,.028)*(.6+.8*n2),smoothstep(-.8,.5,bed));
      float seal=0.;if(laid>0.){float c=floor(texelFetch(tKind,ivec2(mapUV(vP)*vec2(textureSize(tKind,0))),0).a*255./64.+.5);vec3 q;
        if(c<.5){float r=texture(tNoise,p*1.7).b;q=vec3(.060,.061,.064)*(.72+.42*big+.34*r)+smoothstep(.80,.9,r)*.045*near;q=mix(q,vec3(.030),smoothstep(.03,.0,abs(M.g-.5))*.45);}
        else if(c<1.5)q=vec3(.235,.085,.055)*(.74+.34*n2+.3*big);
        else if(c<2.5)q=vec3(.40,.385,.35)*(.72+.2*n2+.3*big);
        else if(c<3.5)q=vec3(.60,.55,.46)*(.8+.25*n2+.2*n);
        else q=lit*vec3(.80,.66,.52)*1.15;
        // A pale kerb along the edge of anything sealed.
        if(c<.5){float k=smoothstep(-.17,-.14,pv)*step(pv,.06);q=mix(q,vec3(.36,.35,.32)*(.75+.4*n2),k);seal=.22;}
        a=mix(a,q,laid);mud*=1.-laid;}
      vec3 m=mix(texture(litter_n,p*.62).xyz,texture(sand_n,p*.41).xyz,path)*2.-1.;
      vec3 nn=normalize(normalize(vN)+vec3(m.x,0.,m.y)*mix(.95,.5,path)*(.25+.75*near)+vec3(n2-.5,0.,n-.5)*.25*path*near);if(laid>0.)nn=normalize(mix(nn,normalize(vN)+vec3(n2-.5,0.,n-.5)*.10*near,laid*.85));
      vec3 col=shadeFast(a,nn,vP,1.-.35*cov.b,sunlight4(vP,vec3(0.,1.,0.),vBase,smoothstep(40.,30.,l)),mix(max(.02,seal*laid),.35,mud));${FINISH}}`
  })
}
function patch(x0, z0, w, step, drop) {
  const n = Math.round(w / step), p = [], idx = []
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * step, z = z0 + j * step; p.push(x, height(x, z) - drop, z) }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2) }
  const nor = []
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * step, z = z0 + j * step, e = step * .6, a = height(x - e, z) - height(x + e, z), b = height(x, z - e) - height(x, z + e), v = new THREE.Vector3(a, 2 * e, b).normalize(); nor.push(v.x, v.y, v.z) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(idx); return g
}
const joined = list => { // several patches as one, so that they cost one draw
  const g = new THREE.BufferGeometry(), idx = []; let o = 0; for (const q of list) { for (const i of q.index.array) idx.push(i + o); o += q.attributes.position.count }
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(o * s); let at = 0; for (const q of list) { a.set(q.attributes[k].array, at); at += q.attributes[k].array.length } g.setAttribute(k, new THREE.BufferAttribute(a, s)) } g.setIndex(idx); return g
}
/** Whether a metre between points follows the ground here to within two and a half centimetres. */
const even = (x0, z0, w) => { for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = x0 + i, z = z0 + j, h = height(x, z); if (Math.abs(height(x + .5, z) - (h + height(x + 1, z)) / 2) > .025 || Math.abs(height(x, z + .5) - (h + height(x, z + 1)) / 2) > .025) return false } return true }
export function ground(tex, scene, mirror) {
  const mat = groundMaterial(tex), T = 20, open = new Map(), later = (x, z) => { const k = Math.floor(x / 60) + ',' + Math.floor(z / 60); open.get(k)?.push(patch(x, z, T, 1, 0)) ?? open.set(k, [patch(x, z, T, 1, 0)]) }
  const coarse = new THREE.Mesh(patch(-HALF, -HALF, HALF * 2, 4, .16), mat); coarse.layers.enable(mirror); scene.add(coarse)
  for (let z = -HALF; z < HALF; z += T) for (let x = -HALF; x < HALF; x += T) {
    let near = 99, low = 99, high = -99, edge = false; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const a = x + i * T / 4, b = z + j * T / 4, h = height(a, b); near = Math.min(near, pathDistance(a, b)); low = Math.min(low, h); high = Math.max(high, h); edge ||= Math.abs(paving(a, b)) < 3 }
    if (data.name !== 'woods' && near >= 12 && (high - low > 1.6 || edge)) { later(x, z); continue }
    const mid = [x + T / 2, z + T / 2], off = data.name === 'woods' ? 0 : data.path.reduce((d, q) => Math.min(d, Math.hypot(q[0] - mid[0], q[1] - mid[1])), 99) // side paths climb away from the trail, where a metre is fine enough
    if (near < 12 && (off >= 23 || data.name !== 'woods' && even(x, z, T))) later(x, z)
    else if (near < 12) scene.add(new THREE.Mesh(patch(x, z, T, .5, 0), mat))
    else if (near < 13) { const c = [x + T / 2, z + T / 2]; let k = 99; for (const q of data.path) k = Math.min(k, Math.hypot(q[0] - c[0], q[1] - c[1])); if (k < 46) scene.add(new THREE.Mesh(patch(x, z, T, 1, 0), mat)) }
  }
  for (const list of open.values()) scene.add(new THREE.Mesh(joined(list), mat))
  return mat
}

// ---------------------------------------------------------------- small things on the ground
// Plants stand in fixed beds, sent to the graphics chip once. Each blade comes and goes with distance at its own moment, by growing.
const PLANT = /* glsl */`
in vec4 iA;in vec3 iB;in float tone;out vec3 vP,vN;out float vS,vT;
void stand(vec3 p){float c=cos(iA.w),s=sin(iA.w);vP=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c);
 float w=position.y*position.y*iB.x;vP.xz+=vec2(sin(time*1.7+iA.x*.8+iA.z*.3),cos(time*1.3+iA.z*.7))*w*.16;vS=tone;vT=iB.y;}`
// Blades: `mid` runs down the middle of the blade, `rank` is its turn to go. A blade is never drawn thinner than most of a pixel, so it cannot sparkle.
const bladeVertex = (a, b) => `${PLANT}
in vec3 mid;in float rank;out vec3 vL,vG;out vec4 vH;
void main(){float d=distance(iA.xz,cameraPosition.xz),fat=max(1.,d*pix*.8/WIDE),keep=min(1.,1.25/fat)*smoothstep(${b.toFixed(1)},${a.toFixed(1)},d+(iB.y-.5)*${((b - a) * .7).toFixed(1)});
 vec3 p=(mid+(position-mid)*min(fat,2.6))*iB.x;p.y*=(.75+.5*fract(iB.y*7.3))*smoothstep(rank,rank+.16,keep*1.16);stand(p);
 vec3 n=normalize(vN),v=normalize(cameraPosition-vP),hv=normalize(v+sun);float ao=.35+.65*tone,sv=skyShare(vP,n,ao,.85*tone),s=sunlight1(vP);
 vL=lightOn(n,v,sv,ao,s,.85*tone);vG=sunCol*s*max(dot(n,sun),0.)*pow(max(dot(n,hv),0.),17.)*.04;vH=hazeAt(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export function clump(blades, tall, spread, wide, seed, lean) {
  const R = random(seed), m = new Mesh(), rank = []
  for (let i = 0; i < blades; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, h = tall * (.45 + R() * .6), f = R() * 6.283, cx = Math.cos(f), cz = Math.sin(f), w = wide * (.6 + R() * .7), b = lean * (.3 + R()) * h, d = a + (R() - .5) * 1.5, rows = [], S = 3
    for (let k = 0; k <= S; k++) { const t = k / S, o = [x + Math.cos(d) * b * t * t, h * t * (1 - .12 * t), z + Math.sin(d) * b * t * t], q = w * (1 - t * t) + .0006, n = [cz * .55 + Math.cos(d) * .2, .75, -cx * .55 + Math.sin(d) * .2]; rows.push([m.vertex([o[0] + cx * q, o[1], o[2] + cz * q], n, 0, t, t, o), m.vertex([o[0] - cx * q, o[1], o[2] - cz * q], n, 1, t, t, o)]); rank.push(i / blades, i / blades) }
    for (let k = 0; k < S; k++) m.quad(rows[k][0], rows[k][1], rows[k + 1][1], rows[k + 1][0])
  }
  const g = geometry(m); g.setAttribute('mid', g.attributes.far); g.deleteAttribute('far'); g.setAttribute('rank', new THREE.Float32BufferAttribute(rank, 1)); g.userData = {blades, wide}; return g
}
export const blades = (dark, light, tip, wide, a, b, dry = 0) => material({
  uniforms: {dark: {value: new THREE.Vector3(...dark)}, light: {value: new THREE.Vector3(...light)}, tip: {value: new THREE.Vector3(...tip)}}, lit: true, vertex: bladeVertex(a, b).replaceAll('WIDE', wide.toFixed(4)), side: THREE.DoubleSide,
  fragment: `in vec3 vP,vL,vG;in vec4 vH;in float vS,vT;uniform vec3 dark,light,tip;void main(){if(vP.y<clipY)discard;vec3 alb=mix(dark,mix(light,tip,vT*vT),smoothstep(0.,1.,vS));alb=mix(alb,dot(alb,vec3(.4,.5,.1))*vec3(1.75,1.38,.80),straw*DRY);vec3 col=mix(alb*vL+vG,vH.rgb,vH.a);${FINISH}}`.replace('DRY', dry.toFixed(2))
})
const litterMaterial = () => material({
  vertex: `${PLANT}void main(){float d=distance(iA.xz,cameraPosition.xz),k=clamp((13.-iB.y*6.-d)/3.,0.,1.);stand(position*iB.x*k);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, side: THREE.DoubleSide,
  fragment: `in vec3 vP,vN;in float vS,vT;void main(){if(vP.y<clipY)discard;vec3 alb=vT<.35?mix(vec3(.20,.115,.07),vec3(.33,.21,.14),vT*2.8):vT<.8?mix(vec3(.30,.25,.19),vec3(.52,.45,.36),vT):vec3(.17,.18,.09);vec3 col=shade(alb,normalize(vN+vec3(sin(vT*40.),0.,cos(vT*31.))*.35),vP,.9,.1,.25);${OUT}}`
})
// Reed beds far off are pictures on crossed cards. They are in place before the real blades in front of them shrink away.
const bedMaterial = map => material({
  lit: true, uniforms: {map: {value: map}}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `${PLANT}out vec2 vUv;out vec3 vL;out vec4 vH;void main(){float d=distance(iA.xz,cameraPosition.xz),k=reflecting>.5?1.:smoothstep(17.,23.,d)*smoothstep(iB.z-.12,iB.z,1.-.45*smoothstep(60.,170.,d));
    stand(position*iB.x*vec3(1.,k,1.));vUv=uv;vec3 n=normalize(vN);vL=lightOn(n,normalize(cameraPosition-vP),skyShare(vP,n,vS,.75),vS,sunlight1(vP),.75);vH=hazeAt(vP);gl_Position=k<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN,vL;in vec4 vH;in vec2 vUv;in float vS,vT;uniform sampler2D map;void main(){if(vP.y<clipY)discard;vec4 t=texture(map,vUv);float a=clamp((t.a-.40)/max(fwidth(t.a),.12)+.5,0.,1.);if(a<.12)discard;
    vec3 alb=mix(vec3(dot(t.rgb,vec3(.3,.6,.1))),t.rgb,.74)*mix(vec3(.52,.62,.42),vec3(.86,.90,.56),vT);alb=mix(alb,dot(alb,vec3(.4,.5,.1))*vec3(1.80,1.42,.84),straw);outColor=vec4(film(mix(alb*vL,vH.rgb,vH.a)),a);}`
})
/** Everything of one sort in one square of ground. */
export class Beds {
  constructor(geo, mat, points, scene, reach, tall, layer, BED = 16) {
    this.reach = reach; this.blades = geo.userData; this.list = []; const sort = new Map()
    for (const p of points) { const k = Math.floor(p[0] / BED) + ',' + Math.floor(p[2] / BED); sort.get(k)?.push(p) ?? sort.set(k, [p]) }
    for (const [k, ps] of sort) {
      const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(ps.length * 4), b = new Float32Array(ps.length * 3), box = new THREE.Box3(); for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(geo.index)
      ps.forEach((p, i) => { a.set(p.slice(0, 4), i * 4); b.set([p[4], p[5], p[6] ?? 0], i * 3); box.expandByPoint(new THREE.Vector3(p[0], p[1], p[2])) }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 3)); g.instanceCount = ps.length
      box.expandByScalar(tall); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(g, mat); if (layer) mesh.layers.enable(layer); scene.add(mesh); this.list.push({mesh, box})
    }
  }
  update(x, z) {
    const {blades: n, wide} = this.blades
    for (const o of this.list) {
      const {min, max} = o.box, dx = Math.max(min.x - x, 0, x - max.x), dz = Math.max(min.z - z, 0, z - max.z), d = Math.hypot(dx, dz); o.mesh.visible = d < this.reach
      // The blades that the program above has shrunk to nothing at this distance need not be sent at all. It is the same sum, for the nearest plant.
      if (n) o.mesh.geometry.setDrawRange(0, 18 * Math.ceil(n * Math.min(1, 1.16 * 1.25 / Math.max(1.25, d * U.pix.value * .8 / wide))))
    }
  }
}
export class Scatter {
  constructor(tex, scene, mirror) {
    const R = random(21), pts = this.pts = {grass: [], leaf: [], reed: [], tuft: []}
    const open = data.name !== 'woods', wild = data.rough ? 1.5 : 1
    for (let s = 0; s < trail.length; s += open ? .02 : .034) { const [x0, z0] = trail.at(s), side = R() < .5 ? -1 : 1, x = x0 + side * (1 + R() * R() * 13) * Math.cos(trail.heading(s)), z = z0 + side * (1 + R() * R() * 13) * Math.sin(trail.heading(s)); if (grass(x, z) > .35 + R() * .3 && wet(x, z) > .05 && !this.covered(x, z) && height(x, z) < 1.5) pts.grass.push([x, height(x, z) - .02, z, R() * 6.283, (.7 + R() * .75) * (open ? wild * (1 + .75 * tall(x, z)) : 1), R()]) }
    for (let i = 0; i < 26000; i++) { const s = R() * trail.length, o = (R() + R() + R() - 1.5) * 9, h = trail.heading(s), [x0, z0] = trail.at(s), x = x0 + o * Math.cos(h), z = z0 + o * Math.sin(h); if (R() < noise(x * .7, z * .7) * (Math.abs(o) < 1 ? .5 : 1.2) * (open ? smooth(1, 4, canopy(x, z)) + .04 : 1) && wet(x, z) > .1) pts.leaf.push([x, floor(x, z) + (onDeck(x, z) ? .012 : .006), z, R() * 6.283, .7 + R() * .8, R()]) }
    // Gum leaves gather along the edges of the deck.
    if (BRIDGE) for (let i = 0; i < 900; i++) { const x = lerp(BRIDGE.x1, BRIDGE.x0, R()), e = Math.pow(R(), 2.2), z = BRIDGE.z + (R() < .55 ? 1 : -1) * (BRIDGE.width / 2 - .06 - e * 1.2); pts.leaf.push([x, .752, z, R() * 6.283, .7 + R() * .7, R()]) }
    for (let i = 0; i < 60000; i++) { const x = (R() - .5) * 2 * HALF * .99, z = (R() - .5) * 2 * HALF * .99, w = wet(x, z); if (w > 1.3 || w < -1.7 - 2.5 * noise(x * .08, z * .08)) continue; const p = pathDistance(x, z), c = canopy(x, z); if (p < 2.4 || c > 5 && R() < .86 || noise(x * .09 + 4, z * .09) < .33) continue; const t = R(); pts.reed.push([x, Math.max(-.35, height(x, z)) - .05, z, R() * 6.283, .75 + R() * .6, t, t]) }
    if (open) { // Reeds stand where the map has them: thick along the edge that can be seen, with a solid bed behind.
      const from = trail.at(0), to = trail.at(trail.length / 2), end = trail.at(trail.length), away = (x, z) => Math.min(...[from, to, end].map(p => Math.hypot(p[0] - x, p[1] - z)))
      for (let i = 0; i < 90000 && pts.reed.length < 9000; i++) { const x = (R() - .5) * 2 * HALF * .99, z = (R() - .5) * 2 * HALF * .99, b = reeds(x, z); if (b < .1 || b > 9 + 20 * R()) continue; const d = away(x, z); if (R() > (b < 9 ? 1.1 - d / 330 : .25)) continue; const t = R(); pts.reed.push([x, Math.max(-.3, height(x, z)) - .05, z, R() * 6.283, .78 + R() * .42, t, t]) }
      // Rough grass too far off for its blades to be drawn.
      if (data.rough) for (let i = 0; i < 9000; i++) { const x = (R() - .5) * 2 * HALF * .99, z = (R() - .5) * 2 * HALF * .99; if (pathDistance(x, z) < 2.6 || grass(x, z) < .5 || reeds(x, z) > -1 || height(x, z) > 1.8) continue; const t = R(); pts.tuft.push([x, height(x, z) - .06, z, R() * 6.283, .24 + R() * .14, .35 + t * .5, t]) }
    }
    const m = new Mesh(); { const L = .058, W = .0075, n = [0, 1, 0], a = m.vertex([-L, 0, 0], n, 0, 0), b = m.vertex([-L * .2, .006, W], n, 0, 0), c = m.vertex([-L * .1, .003, -W], n, 0, 0), d = m.vertex([L * .5, .012, W * 1.6], n, 0, 0), e = m.vertex([L * .5, .008, -W * .1], n, 0, 0), f = m.vertex([L, .004, W * 2.6], n, 0, 0); m.i.push(a, b, c, c, b, d, c, d, e, e, d, f) }
    const cards = new Mesh(), Rr = random(4)
    for (let k = 0; k < 3; k++) { const a = k * 1.05 + Rr(), c = Math.cos(a), s = Math.sin(a), w = 1.5, h = 2.15, n = [s * .3, .85, c * .3], e = .004; cards.quad(cards.vertex([-c * w, 0, s * w], n, .5 + e, 1 - e, .45), cards.vertex([c * w, 0, -s * w], n, 1 - e, 1 - e, .45), cards.vertex([c * w, h, -s * w], n, 1 - e, .5 + e, 1), cards.vertex([-c * w, h, s * w], n, .5 + e, .5 + e, 1)) }
    const G = blades([.03, .05, .012], [.20, .27, .055], [.36, .37, .14], .0042, 14, 36)
    this.beds = [...[0, 1].map(i => new Beds(clump(26, .34, .2, .0042, 40 + i, .75), G, pts.grass.filter((_, k) => k % 2 === i), scene, 36, .6)), new Beds(geometry(m), litterMaterial(), pts.leaf, scene, 13, .2), new Beds(clump(24, 2.05, .42, .0075, 9, .12), blades([.03, .03, .014], [.13, .155, .05], [.30, .235, .10], .0075, 23, 34, 1), pts.reed, scene, 34, 2.8), new Beds(geometry(cards), bedMaterial(tex.atlas), pts.reed.concat(pts.tuft), scene, 420, 3.4, mirror, 64)]
  }
  covered(x, z) { return BRIDGE && Math.abs(z - BRIDGE.z) < BRIDGE.width / 2 + .1 && x < BRIDGE.x0 + .3 && x > BRIDGE.x1 - .3 }
  update(cam) { for (const b of this.beds) b.update(cam.position.x, cam.position.z) }
}

// ---------------------------------------------------------------- water
export function water(scene) {
  const g = new THREE.PlaneGeometry(2800, 2800); g.rotateX(-Math.PI / 2)
  const u = {mirror: {value: null}, mirrorOn: {value: 0}, screen: {value: new THREE.Vector2(1, 1)}}
  const m = new THREE.Mesh(g, material({
    uniforms: u, transparent: true, depthWrite: true, vertex: 'out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: /* glsl */`in vec3 vP;uniform sampler2D mirror;uniform float mirrorOn;uniform vec2 screen;
    vec2 wave(vec2 p,float t){float e=.0136;vec2 q=p*.125+vec2(t,t*.6)*.125;float a=texture(tNoise,q).a;return vec2(a-texture(tNoise,q+vec2(e,0.)).a,a-texture(tNoise,q+vec2(0.,e)).a)*9.;}
    void main(){
      vec3 v=normalize(cameraPosition-vP);float l=length(cameraPosition-vP),w=mix(texture(tPlace,mapUV(vP)).b*25.5-12.75,-9.,beyond(vP)),open=smoothstep(-1.5,-9.,w);
      vec2 r=(wave(vP.xz*.9,time*.12)*.55+wave(vP.xz*vec2(3.6,2.9),-time*.21)*.45)*mix(.05,.13,open)*mix(1.,.45,smoothstep(20.,150.,l));
      vec3 n=normalize(vec3(r.x,1.,r.y));float f=.02+.98*pow(1.-max(dot(n,v),0.),5.);
      vec3 rd=reflect(-v,n);rd.y=abs(rd.y);vec3 sky=skyBase(rd)*mix(1.,skyVis(vP+vec3(0.,.3,0.)),.85*(1.-open));
      if(mirrorOn>0.){vec2 q=gl_FragCoord.xy/screen+r*vec2(.10,.34);sky=mix(sky,texture(mirror,clamp(q,.002,.998)).rgb,mirrorOn);}
      float depth=smoothstep(.9,-1.6,w);vec3 body=mix(vec3(.060,.045,.026),vec3(.013,.014,.010),depth)*(.25+skyVis(vP+vec3(0.,.5,0.))*1.6);
      vec3 col=mix(body,sky,clamp(f*1.05,0.,1.));
      vec3 hv=normalize(v+sun);col+=sunCol*sunlight(vP,vec3(0,1,0))*pow(max(dot(n,hv),0.),420.)*.8;
      ${OUT}outColor.a=mix(.86,1.,depth);}`
  }))
  m.position.y = 0; m.frustumCulled = false; scene.add(m); return {mesh: m, uniforms: u}
}
