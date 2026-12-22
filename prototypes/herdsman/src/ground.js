// The trail, litter, grass, reeds and water.
import * as THREE from 'three'
import {BRIDGE, HALF, clamp, data, floor, grass, height, hide, lerp, noise, onDeck, pathDistance, random, smooth, trail, wet, canopy} from './world.js'
import {material, OUT, U} from './light.js'
import {Batch, geometry, leafMaterial} from './forest.js'
import {Mesh} from './grow.js'

function groundMaterial(tex) {
  const u = Object.fromEntries(['sand', 'sand_n', 'litter', 'litter_n', 'grass'].map(k => [k, {value: tex[k]}]))
  return material({
    uniforms: u,
    vertex: 'out vec3 vP,vN;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: sub(/* glsl */`in vec3 vP,vN;uniform sampler2D sand,sand_n,litter,litter_n,grass;
    vec3 sq(vec3 c){return c*c;}
    // One curled strip of bark or a long leaf in each cell, turned at random.
    vec4 strip(vec2 p,float w,float soft){vec2 i=floor(p),f=fract(p)-.5;float h=hash1(i),a=h*6.283;f+=(vec2(hash1(i+7.),hash1(i+3.))-.5)*.25;f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;f.y+=f.x*f.x*(h-.5)*1.6;
      float e=w*(.5+hash1(i+11.))*(1.-pow(abs(f.x)*2.4,2.));float k=smoothstep(e+soft,e-soft*.3,abs(f.y))*step(abs(f.x),.41)*step(.3,hash1(i+5.));return vec4(vec3(h,hash1(i+9.),f.y/max(e,.01)),k);}
    void main(){if(vP.y<clipY)discard;
      vec2 p=vP.xz;float l=length(vP-cameraPosition),near=smoothstep(26.,5.,l);
      vec4 cov=texture(tCover,mapUV(vP));float d=texture(tPlace,mapUV(vP)).r*12.75;
      float n=vnoise(p*1.7),n2=vnoise(p*6.3),big=fbm(p*.23);
      float edge=d+(n-.5)*.62+(n2-.5)*.22,path=smoothstep(1.42,1.02,edge);if(vP.x<BX0-.35&&vP.x>BX1+.35&&abs(vP.z-BZ)<2.2)path=0.;
      float worn=smoothstep(1.05,.25,abs(d-.12)+(n-.5)*.5);
      // Two wheel-wide lines are worn paler by feet and bikes. Litter collects between and beside them.
      vec3 s=sq(mix(texture(sand,p*.41).rgb,texture(sand,p.yx*1.73+.3).rgb,.45));s=mix(vec3(dot(s,vec3(.33))),s,.55)*mix(vec3(.90,.80,.70),vec3(1.22,1.18,1.06),worn)*(.82+.36*big);
      vec3 lit=sq(mix(texture(litter,p*.62).rgb,texture(litter,p.yx*.27+.5).rgb,.4));lit=mix(lit,lit*vec3(1.08,.96,.86),big);lit=mix(vec3(dot(lit,vec3(.33))),lit,.8)*vec3(2.45,2.75,3.1)*(.55+.6*n);
      float soft=clamp(l*.006,.012,.2),fade=smoothstep(24.,4.,l);
      for(int k=0;k<4;k++){float f=float(k),r=f*1.1+.4;vec4 q=strip(mat2(cos(r),-sin(r),sin(r),cos(r))*p*(5.2+f*2.3)+f*17.3,.055+.02*f,soft);
        vec3 c=q.x<.55?mix(vec3(.30,.255,.20),vec3(.50,.455,.385),q.y):mix(vec3(.17,.12,.08),vec3(.33,.25,.18),q.y);lit=mix(lit,c*(1.-.35*max(q.z,0.)),q.w*fade*.92);}
      vec3 g=sq(texture(grass,p*.55).rgb)*mix(vec3(.42,.50,.42),vec3(.66,.72,.50),n);
      float fall=smoothstep(.62,.80,vnoise(p*2.9+8.)*.55+vnoise(p*.55)*.55)*.55;
      vec3 a=mix(mix(lit,g*.8,smoothstep(.25,.75,cov.r+(n2-.5)*.45)),mix(s,lit,fall*(1.-worn*.75)),path);
      float mud=cov.g*(1.-path);a=mix(a,vec3(.055,.044,.032)*(.7+.6*n2),mud*.85);
      a*=1.-.62*cov.b*(1.-path*.6);
      vec3 m=mix(texture(litter_n,p*.62).xyz,texture(sand_n,p*.41).xyz,path)*2.-1.;
      vec3 nn=normalize(normalize(vN)+vec3(m.x,0.,m.y)*mix(.95,.5,path)*(.35+.65*near)+vec3(n2-.5,0.,n-.5)*.25*path*near);
      vec3 col=shade(a,nn,vP,1.-.35*cov.b,0.,mix(.02,.35,mud));${OUT}}`)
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
const sub = f => f.replaceAll('BX0', BRIDGE.x0.toFixed(1)).replaceAll('BX1', BRIDGE.x1.toFixed(1)).replaceAll('BZ', BRIDGE.z.toFixed(1))
export function ground(tex, scene, mirror) {
  const mat = groundMaterial(tex), T = 20
  const coarse = new THREE.Mesh(patch(-HALF, -HALF, HALF * 2, 4, .16), mat); coarse.layers.enable(mirror); scene.add(coarse)
  for (let z = -HALF; z < HALF; z += T) for (let x = -HALF; x < HALF; x += T) {
    let near = 99; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) near = Math.min(near, pathDistance(x + i * T / 4, z + j * T / 4))
    if (near < 12) scene.add(new THREE.Mesh(patch(x, z, T, .5, 0), mat))
    else if (near < 13) { const c = [x + T / 2, z + T / 2]; let k = 99; for (const q of data.path) k = Math.min(k, Math.hypot(q[0] - c[0], q[1] - c[1])); if (k < 46) scene.add(new THREE.Mesh(patch(x, z, T, 1, 0), mat)) }
  }
  return mat
}

// ---------------------------------------------------------------- small things on the ground
const tuftVertex = /* glsl */`
in vec4 iA;in vec3 iB;in float shade;out vec3 vP,vN;out float vS,vT,vK;
void main(){float c=cos(iA.w),s=sin(iA.w);vec3 p=position*iB.x;p.y*=.75+.5*fract(iB.y*7.3);vP=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;
 vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c);float w=position.y*position.y*iB.x;vP.xz+=vec2(sin(time*1.7+iA.x*.8+iA.z*.3),cos(time*1.3+iA.z*.7))*w*.16;
 vS=shade;vT=iB.y;vK=iB.z;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
function clump(blades, tall, spread, wide, seed, lean) {
  const R = random(seed), m = new Mesh()
  for (let i = 0; i < blades; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, h = tall * (.45 + R() * .6), f = R() * 6.283, cx = Math.cos(f), cz = Math.sin(f), w = wide * (.6 + R() * .7), b = lean * (.3 + R()) * h, d = a + (R() - .5) * 1.5, rows = [], S = 3
    for (let k = 0; k <= S; k++) { const t = k / S, o = [x + Math.cos(d) * b * t * t, h * t * (1 - .12 * t), z + Math.sin(d) * b * t * t], q = w * (1 - t * t) + .0006, n = [cz * .55 + Math.cos(d) * .2, .75, -cx * .55 + Math.sin(d) * .2]; rows.push([m.vertex([o[0] + cx * q, o[1], o[2] + cz * q], n, 0, t, t), m.vertex([o[0] - cx * q, o[1], o[2] - cz * q], n, 1, t, t)]) }
    for (let k = 0; k < S; k++) m.quad(rows[k][0], rows[k][1], rows[k + 1][1], rows[k + 1][0])
  }
  return geometry(m)
}
const tuft = (dark, light, tip) => material({
  uniforms: {dark: {value: new THREE.Vector3(...dark)}, light: {value: new THREE.Vector3(...light)}, tip: {value: new THREE.Vector3(...tip)}}, vertex: tuftVertex, side: THREE.DoubleSide,
  fragment: `in vec3 vP,vN;in float vS,vT,vK;uniform vec3 dark,light,tip;void main(){if(vP.y<clipY)discard;vec3 alb=mix(dark,mix(light,tip,vT*vT),smoothstep(0.,1.,vS));vec3 col=shade(alb,normalize(vN),vP,.35+.65*vS,.85*vS,.18);${OUT}}`
})
export class Scatter {
  constructor(tex, scene, mirror) {
    const R = random(21), pts = this.pts = {grass: [], leaf: [], reed: [], stick: []}
    for (let s = 0; s < trail.length; s += .034) { const [x0, z0] = trail.at(s), side = R() < .5 ? -1 : 1, x = x0 + side * (1 + R() * R() * 13) * Math.cos(trail.heading(s)), z = z0 + side * (1 + R() * R() * 13) * Math.sin(trail.heading(s)); if (grass(x, z) > .35 + R() * .3 && wet(x, z) > .05 && !this.covered(x, z)) pts.grass.push([x, height(x, z) - .02, z, R() * 6.283, .7 + R() * .75, R()]) }
    for (let i = 0; i < 26000; i++) { const s = R() * trail.length, o = (R() + R() + R() - 1.5) * 9, h = trail.heading(s), [x0, z0] = trail.at(s), x = x0 + o * Math.cos(h), z = z0 + o * Math.sin(h); if (R() < noise(x * .7, z * .7) * (Math.abs(o) < 1 ? .5 : 1.2) && wet(x, z) > .1) pts.leaf.push([x, floor(x, z) + (onDeck(x, z) ? .012 : .006), z, R() * 6.283, .7 + R() * .8, R()]) }
    // Gum leaves gather along the edges of the deck.
    for (let i = 0; i < 900; i++) { const x = lerp(BRIDGE.x1, BRIDGE.x0, R()), e = Math.pow(R(), 2.2), z = BRIDGE.z + (R() < .55 ? 1 : -1) * (BRIDGE.width / 2 - .06 - e * 1.2); pts.leaf.push([x, .752, z, R() * 6.283, .7 + R() * .7, R()]) }
    for (let i = 0; i < 60000; i++) { const x = (R() - .5) * 2 * HALF * .99, z = (R() - .5) * 2 * HALF * .99, w = wet(x, z); if (w > 1.3 || w < -1.7 - 2.5 * noise(x * .08, z * .08)) continue; const p = pathDistance(x, z), c = canopy(x, z); if (p < 2.4 || c > 5 && R() < .86 || noise(x * .09 + 4, z * .09) < .33) continue; pts.reed.push([x, Math.max(-.35, height(x, z)) - .05, z, R() * 6.283, .75 + R() * .6, R()]) }
    this.grass = [0, 1, 2].map(i => new Batch(clump(26, .34, .2, .0042, 40 + i, .75), this.gm ??= tuft([.03, .05, .012], [.20, .27, .055], [.36, .37, .14]), 1500))
    const m = new Mesh(); { const L = .058, W = .0075, n = [0, 1, 0], a = m.vertex([-L, 0, 0], n, 0, 0), b = m.vertex([-L * .2, .006, W], n, 0, 0), c = m.vertex([-L * .1, .003, -W], n, 0, 0), d = m.vertex([L * .5, .012, W * 1.6], n, 0, 0), e = m.vertex([L * .5, .008, -W * .1], n, 0, 0), f = m.vertex([L, .004, W * 2.6], n, 0, 0); m.i.push(a, b, c, c, b, d, c, d, e, e, d, f) }
    this.leaf = new Batch(geometry(m), material({vertex: tuftVertex.replace('p.y*=.75+.5*fract(iB.y*7.3);', ''), side: THREE.DoubleSide, fragment: `in vec3 vP,vN;in float vS,vT,vK;void main(){if(vP.y<clipY)discard;vec3 alb=vT<.35?mix(vec3(.20,.115,.07),vec3(.33,.21,.14),vT*2.8):vT<.8?mix(vec3(.30,.25,.19),vec3(.52,.45,.36),vT):vec3(.17,.18,.09);vec3 col=shade(alb,normalize(vN+vec3(sin(vT*40.),0.,cos(vT*31.))*.35),vP,.9,.1,.25);${OUT}}`}), 3600)
    this.reed = new Batch(clump(24, 2.05, .42, .0075, 9, .12), tuft([.03, .03, .014], [.13, .155, .05], [.30, .235, .10]), 420)
    const cards = new Mesh(), Rr = random(4)
    for (let k = 0; k < 3; k++) { const a = k * 1.05 + Rr(), c = Math.cos(a), s = Math.sin(a), w = 1.5, h = 2.15, n = [s * .3, .85, c * .3], e = .004; cards.quad(cards.vertex([-c * w, 0, s * w], n, .5 + e, 1 - e, .45), cards.vertex([c * w, 0, -s * w], n, 1 - e, 1 - e, .45), cards.vertex([c * w, h, -s * w], n, 1 - e, .5 + e, 1), cards.vertex([-c * w, h, s * w], n, .5 + e, .5 + e, 1)) }
    this.far = new Batch(geometry(cards), leafMaterial(tex.atlas), 5200); this.far.mesh.layers.enable(mirror)
    scene.add(...this.grass.map(b => b.mesh), this.leaf.mesh, this.reed.mesh, this.far.mesh)
  }
  covered(x, z) { return Math.abs(z - BRIDGE.z) < BRIDGE.width / 2 + .1 && x < BRIDGE.x0 + .3 && x > BRIDGE.x1 - .3 }
  update(cam) {
    const {x, z} = cam.position, d = cam.getWorldDirection(new THREE.Vector3()), L = Math.hypot(d.x, d.z) || 1, dx = d.x / L, dz = d.z / L
    const seen = (p, r, back = 2) => { const a = p[0] - x, b = p[2] - z, q = a * a + b * b; if (q > r * r) return -1; const f = a * dx + b * dz, s = Math.abs(a * dz - b * dx), wide = cam.aspect * Math.tan(cam.fov * Math.PI / 360) * 1.15; return f > -back && s < f * wide + 3 ? Math.sqrt(q) : -1 }
    this.grass.forEach(b => b.reset()); this.leaf.reset(); this.reed.reset(); this.far.reset()
    this.pts.grass.forEach((p, i) => { const q = seen(p, 30); if (q >= 0) this.grass[i % 3].push(p[0], p[1], p[2], p[3], p[4] * smooth(30, 20, q), p[5]) })
    for (const p of this.pts.leaf) if (seen(p, 13, 1) >= 0) this.leaf.push(...p)
    for (const p of this.pts.reed) { const q = seen(p, 420, 3); if (q < 0) continue; if (q < 26) this.reed.push(...p); else if (p[5] < (q > 120 ? .55 : .8)) this.far.push(p[0], p[1], p[2], p[3], p[4], p[5]) }
    this.grass.forEach(b => b.flush()); this.leaf.flush(); this.reed.flush(); this.far.flush()
  }
}

// ---------------------------------------------------------------- water
export function water(scene) {
  const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2); g.rotateX(-Math.PI / 2)
  const u = {mirror: {value: null}, mirrorOn: {value: 0}, screen: {value: new THREE.Vector2(1, 1)}}
  const m = new THREE.Mesh(g, material({
    uniforms: u, transparent: true, depthWrite: true, vertex: 'out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: /* glsl */`in vec3 vP;uniform sampler2D mirror;uniform float mirrorOn;uniform vec2 screen;
    vec2 wave(vec2 p,float t){float e=.35;float a=fbm(p+vec2(t,t*.6)),b=fbm(p+vec2(e+t,t*.6)),c=fbm(p+vec2(t,e+t*.6));return vec2(a-b,a-c)/e;}
    void main(){
      vec3 v=normalize(cameraPosition-vP);float l=length(cameraPosition-vP),w=texture(tPlace,mapUV(vP)).b*25.5-12.75,open=smoothstep(-1.5,-9.,w);
      vec2 r=(wave(vP.xz*.9,time*.12)*.55+wave(vP.xz*vec2(3.6,2.9),-time*.21)*.45)*mix(.05,.13,open)*mix(1.,.45,smoothstep(20.,150.,l));
      vec3 n=normalize(vec3(r.x,1.,r.y));float f=.02+.98*pow(1.-max(dot(n,v),0.),5.);
      vec3 rd=reflect(-v,n);rd.y=abs(rd.y);vec3 sky=skyBase(rd)*mix(1.,skyVis(vP+vec3(0.,.3,0.)),.85*(1.-open));
      if(mirrorOn>.5){vec2 q=gl_FragCoord.xy/screen;q.y=1.-0.-q.y;q=vec2(gl_FragCoord.x/screen.x,gl_FragCoord.y/screen.y)+r*vec2(.10,.34);sky=texture(mirror,clamp(q,.002,.998)).rgb;}
      float depth=smoothstep(.9,-1.6,w);vec3 body=mix(vec3(.060,.045,.026),vec3(.013,.014,.010),depth)*(.25+skyVis(vP+vec3(0.,.5,0.))*1.6);
      vec3 col=mix(body,sky,clamp(f*1.05,0.,1.));
      vec3 hv=normalize(v+sun);col+=sunCol*sunlight(vP,vec3(0,1,0))*pow(max(dot(n,hv),0.),420.)*.8;
      ${OUT}outColor.a=mix(.86,1.,depth);}`
  }))
  m.position.y = 0; m.frustumCulled = false; scene.add(m); return {mesh: m, uniforms: u}
}
