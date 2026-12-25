// Draws every tree on the stretch. How much of each is drawn depends only on how far away it is, worked out
// afresh for each frame in the vertex programs, so nothing pops in, blinks or swaps as you run.
import * as THREE from 'three'
import * as W from './world.js'
import {height, pathDistance, random} from './world.js'
import {CORNER, FINISH, PIXEL, U, material} from './light.js'
import {meshes, skeleton} from './grow.js'
import seen from '../data/seen.bin'

// Metres from the eye. Near limbs have turned into far limbs by SIMPLE. Between FLAT[0] and FLAT[3] a tree hands over to a picture of itself.
const SIMPLE = 14, SPARSE = 27, FLAT = [34, 40, 41, 47]
const HOLD = `const float SIMPLE=${SIMPLE.toFixed(1)};const vec4 FLAT=vec4(${FLAT.map(v => v.toFixed(1)).join()});`
// A light wind off the land. The whole crown leans and comes back, limbs farther out move more and in their own time, and gusts wander over the wood.
// Limbs, leaves and the pictures of far trees all move by this, so nothing comes apart. `p` is a place on the tree, `out_` how far it is from the trunk.
const WIND = /* glsl */`vec3 breeze(vec3 p,float out_){
  float ph=iA.x*.37+iA.z*.23,gust=.35+.65*smoothstep(-.5,1.,sin(time*.21-iA.x*.035-iA.z*.02)+.4*sin(time*.53+iA.z*.05)),w=max(0.,p.y-1.2)*(.0095+.0046*out_)*gust;
  return vec3(sin(time*1.15+ph+p.y*.12)+.45*sin(time*2.4+ph*1.7+p.x*.7+p.y*.5),-.22*sin(time*1.9+ph+p.x*.6-p.z*.5),.7*cos(time*.95+ph*1.3+p.y*.1)+.4*sin(time*2.15+ph+p.z*.7+p.y*.4))*w;
}`
const PLACE = /* glsl */`
in vec4 iA;in vec3 iB,iC;in float tone,rad;in vec3 far;out vec3 vP,vN;out vec2 vUv;out float vS,vT,vUp;
${HOLD}
// A tree placed by hand never hands over to a picture. At the bridge they are single meshes, so their distance is taken from the bridge; the rest (iB.z of 2) stand on their own spot.
float away(){return iB.z>1.5?min(distance(iA.xz,cameraPosition.xz),30.):iB.z>.5?clamp(length(cameraPosition.xz-vec2(7.,2.))-14.,0.,30.):distance(iA.xz,cameraPosition.xz);}
vec3 spin(vec3 p){float c=cos(iA.w),s=sin(iA.w);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
// A dome beside the trail is kept clipped like a hedge: what would hang over it is pressed back to a leafy face, up to head height. iC is the way to the trail and how far off it is.
vec3 clipped(vec3 q){float lim=min(2.3,iC.z-.35),over=lim-iC.z+dot(q.xz,iC.xy);return iC.z>0.&&over>0.?-vec3(iC.x,0.,iC.y)*over*.93*smoothstep(3.7,2.7,q.y):vec3(0.);}
${WIND}
void place(vec3 p,vec3 n,float sway){
  vN=spin(n);vP=spin(p*iB.x);vUp=p.y;vP+=clipped(vP)+iA.xyz+sway*breeze(p,length(p.xz));
  vUv=uv;vS=tone;vT=iB.y;
}`
// The bark photograph, greyed and tinted. A flooded gum is rough and grey-brown only as far as its first forks; above that it is smooth and pale, with a few old plates hanging on. `pale` is 1 for those.
const BARK = /* glsl */`vec3 barkTone(vec2 uv,float up){
  vec3 c=texture(map,uv).rgb;c*=c;c*=.62+1.1*dot(c,vec3(.6,.9,.5));c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,sat)*tint;
  if(pale>0.){float q=texture(tNoise,uv*vec2(.31,.11)).g,k=texture(tNoise,uv*vec2(.9,.23)+.4).b,s=smoothstep(2.3,4.6,up+(q-.5)*3.2);c=mix(c,mix(vec3(.265,.245,.212),vec3(.45,.425,.375),smoothstep(.25,.75,k*.6+q*.4))*(.80+.9*min(.35,c.g)),s);}
  return c;}`
export const barkMaterial = (map, normal, tint, sat = 1, gloss = .05, distant = false, pale = 0) => material({
  uniforms: {map: {value: map}, nmap: {value: normal}, tint: {value: new THREE.Vector3(...tint)}, sat: {value: sat}, pale: {value: pale}}, side: THREE.DoubleSide, alphaToCoverage: true, lit: true,
  vertex: `${PLACE}\n${CORNER}${distant ? 'out float vA;' : 'out float vA,vNear;'}void main(){float d=away();
    ${distant ? // Both sets of limbs look up the sun at every dot, so a trunk is lit the same before and after one takes over from the other.
      // Twigs thinner than a pixel fade instead of glittering, and the whole tree slims away behind its own picture.
      'float r=rad*(1.-smoothstep(FLAT.z,FLAT.w,d)),w=max(r,d*pix*.55/iB.x);vA=clamp(r/w,0.,1.);place(position+normal*(w-rad),normal,1.);' : 'float t=smoothstep(9.5,SIMPLE,d),w=max(rad,d*pix*.55/iB.x)*t;vA=rad>0.&&w>rad?rad/w:1.;vNear=smoothstep(SIMPLE,10.,d);place(mix(position,far,t)+normal*(rad>0.?max(0.,w-rad):0.),normal,1.);'}
    corner(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN;in vec2 vUv;in float vS,vT,vUp;${distant ? 'in float vA;' : 'in float vA,vNear;'}${PIXEL}uniform sampler2D map,nmap;uniform vec3 tint;uniform float sat,pale;${BARK}
  void main(){if(vP.y<clipY)discard;if(vA<.06)discard;
    vec3 n=normalize(vN),t=normalize(cross(vec3(0,1,0)+n.yzx*.01,n)),b=cross(n,t);
    vec3 m=texture(nmap,vUv*vec2(1.,1.35)).xyz*2.-1.;n=normalize(n+(t*m.x+b*m.y)*(pale>0.?mix(.9,.18,smoothstep(2.6,4.2,vUp)):.9));
    vec3 alb=barkTone(vUv*vec2(1.,1.35),vUp)*(.74+.52*vT);
    alb=mix(alb*vec3(.42,.38,.33),alb,smoothstep(-.05,.9,vP.y));
    vec3 col=shadeFast(alb,n,vP,min(vS,1.),${distant ? 'sunlight1(vP)' : 'vNear>=1.?sunlight4(vP,normalize(vN),vBase,1.):vNear>0.?mix(sunlight1(vP),sunlight4(vP,normalize(vN),vBase,1.),vNear):sunlight1(vP)'},${gloss.toFixed(2)});col=mix(col,dot(col,vec3(.25,.6,.15))*vec3(1.05,1.,.92),.38);${FINISH}outColor.a=vA;}`
})
// How fast leaves thin out with distance. A wood hides it, a tree on its own does not, so it depends on how many trees there are.
const THIN = {value: .085}, share = d => Math.min(1, 1.14 / Math.pow(1 + (d - 10) * THIN.value, 1.1) + .02)
// Leaves: a card shrinks to nothing as its turn comes, and the ones that stay grow to fill the gap.
export const leafMaterial = map => material({
  lit: true, uniforms: {map: {value: map}, thin: THIN}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `${PLACE}uniform float thin;
  out vec3 vL;out vec4 vH;out float vF;flat out float vIn;
  void main(){float d=away(),gone=iB.z>.5?0.:smoothstep(FLAT.z,FLAT.w,d),keep=1./pow(1.+max(0.,d-10.)*thin,1.1),k=smoothstep(rad,rad+.12,keep*1.12*(1.-gone));vIn=dot(far,far)<1e-6?1.:0.;vF=1.;
    vec3 c=spin(position*iB.x);c+=clipped(c)+iA.xyz;float eye=distance(c,cameraPosition),path=texture(tPlace,mapUV(c)).r*12.75;
    // Nothing hangs in the runner's face: a spray that comes too near, or that hangs low over the trail, draws back into its twig. It never turns to glass.
    k*=smoothstep(.75,1.8,eye)*(iC.z>0.?1.:mix(1.,smoothstep(1.,2.1,path),smoothstep(3.7,2.8,c.y)));
    if(k<=.004&&vIn<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 card=spin(far*iB.x)*min(2.15,inversesqrt(keep))*k,q=c+card;
    vN=spin(normal);vP=q+breeze(position,length(position.xz))+vec3(sin(time*2.3+position.x*3.+iA.z),sin(time*2.9+position.z*4.),cos(time*2.1+position.y*3.))*(.008+.045*length(card));vUv=uv;vS=tone;vT=iB.y;vUp=0.;
    // Light and haze change slowly across a card, so its corners are enough.
    // Farther off a card is lit by the light at its middle: it is drawn with fewer corners there, and must not change as they go.
    vec3 lit=mix(vP,c,smoothstep(8.,SIMPLE,d)),v=normalize(cameraPosition-vP),n=normalize(vN);float thru=uv.x<.5&&uv.y>.5?.15:.75;vL=lightOn(n,v,skyShare(vP,n,vS,thru),vS,mix(farSun(lit),sunlight1(lit),.78),thru)+lamps(vP,n,thru);vH=hazeAt(vP);
    // The dark inside of a billow goes before the leaves that hide it do, up close and again where the picture takes over.
    if(vIn>.5)vF=smoothstep(1.6,3.4,length(vP-cameraPosition))*(iC.z>0.?1.:mix(1.,smoothstep(1.9,3.4,path),smoothstep(4.6,3.2,vP.y)))*(iB.z>.5?1.:smoothstep(FLAT.y+2.,FLAT.y,d));
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN,vL;in vec4 vH;in vec2 vUv;in float vS,vT,vF;flat in float vIn;uniform sampler2D map;
  void main(){if(vP.y<clipY)discard;
    vec4 t=texture(map,vUv);vec2 q=vUv*2048.;float lod=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));
    // Close leaves have crisp edges. Farther ones thin out into a veil, as needles do.
    float a=clamp((t.a-.45)/max(fwidth(t.a),.08)+.5,0.,1.);a=mix(a,t.a*1.05,smoothstep(.6,2.4,lod));float leafy=1.;
    if(vIn>.5){vec3 w=abs(vN);vec2 c=w.y>.6?vP.xz:w.x>w.z?vP.zy:vP.xy;float q=texture(tNoise,c*1.9).b*.55+texture(tNoise,c*.61).g*.45,near=smoothstep(.10,.03,length(fwidth(c))),e=mix(q,texture(tNoise,c*4.3).r,.55*near);
      // Its edge is eaten away in clumps the size of leaves, or it would stand in the crown as a smooth black ball against the sky.
      float rim=smoothstep(.88,.30,abs(dot(normalize(vN),normalize(cameraPosition-vP))));a=clamp((e+vF*1.5-1.05-rim*1.02)/.12,0.,1.);leafy=mix(2.1,.2+6.5*e*e*e+2.*e*e,near);}
    if(a<.12)discard;
    vec3 alb=mix(vec3(dot(t.rgb,vec3(.3,.6,.1))),t.rgb,.74)*mix(vec3(.52,.62,.42),vec3(.86,.90,.56),vT)*leafy;
    outColor=vec4(film(mix(alb*vL,vH.rgb,vH.a)),a);}`
})
export const depthMaterial = map => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: {...U, map: {value: map}}, side: THREE.DoubleSide,
  vertexShader: `precision highp float;uniform mat4 viewMatrix,projectionMatrix;uniform vec3 cameraPosition;uniform float time;in vec3 position,normal;in vec2 uv;\n${PLACE}
  void main(){vec3 p=position;${map ? 'p+=far*1.32*(1.-smoothstep(.46,.5,rad));' : ''}place(p,normal,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragmentShader: `precision highp float;in vec3 vP,vN;in vec2 vUv;in float vS,vT;out vec4 o;uniform sampler2D map;void main(){${map ? 'if(texture(map,vUv).a<.5)discard;' : ''}o=vec4(1.);}`
})
export function geometry(m) {
  const g = new THREE.BufferGeometry(), a = (k, v, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); a('position', m.p, 3); a('normal', m.n, 3); a('uv', m.uv, 2); a('tone', m.a, 1); a('far', m.q, 3); if (m.r) a('rad', m.r, 1); g.setIndex(m.i); g.userData.first = m.first ?? 0
  return g
}
/** An instanced batch whose list of instances is rewritten as the view moves. */
export class Batch {
  constructor(geo, mat, max, share = 1, clip = false) {
    this.max = max; this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.c = clip ? new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3) : null; this.c?.setUsage(THREE.DynamicDrawUsage)
    this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage)
    this.geo = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) this.geo.setAttribute(k, geo.attributes[k]); this.geo.setIndex(geo.index); this.first = geo.userData.first ?? 0; if (share < 1) this.share(share)
    this.geo.setAttribute('iA', this.a); this.geo.setAttribute('iB', this.b); if (clip) this.geo.setAttribute('iC', this.c); this.geo.instanceCount = 0
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.n = 0
  }
  /** Draws only the first part of the leaves, and always all of what stands before them in the list. */
  share(k) { const n = this.geo.index.count - this.first; this.geo.setDrawRange(0, this.first + Math.ceil(n / 3 * k) * 3) }
  reset() { this.n = 0 }
  push(x, y, z, rot, scale, tint, extra = 0, clip = null) { if (this.n >= this.max) return; const i = this.n++, a = this.a.array, b = this.b.array; a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = rot; b[i * 3] = scale; b[i * 3 + 1] = tint; b[i * 3 + 2] = extra; if (this.c) this.c.array.set(clip ?? [0, 0, 0], i * 3) }
  flush() {
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (!this.n) return
    for (const t of this.c ? [this.a, this.b, this.c] : [this.a, this.b]) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * t.itemSize); t.needsUpdate = true }
  }
}

// ---------------------------------------------------------------- pictures of whole trees, for the distance
const VIEWS = 8, CELL = [176, 224], BOX = {r: 5.6, y0: -.45, y1: 10.2}, ROWS = 8
const KEEP = 1 / Math.pow(1 + (FLAT[2] - 10) * .02, 1.1), GROW = Math.min(2.15, 1 / Math.sqrt(KEEP))
/** How far each tree reaches to either side, height by height and view by view, so its picture is cut close and little empty air is painted. */
function outlines(geos) {
  const K = geos.length, px = new Uint8Array(VIEWS * K * (ROWS + 1) * 4), step = (BOX.y1 - BOX.y0) / ROWS
  geos.forEach((g, k) => {
    const lo = Array.from({length: VIEWS}, () => new Float32Array(ROWS).fill(9)), hi = Array.from({length: VIEWS}, () => new Float32Array(ROWS).fill(-9))
    const add = (g, move) => { const p = g.attributes.position.array, q = g.attributes.far.array, r = g.attributes.rad.array, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) for (let v = 0; v < VIEWS; v++) { const a = v / VIEWS * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let x0 = 9, x1 = -9, y0 = 99, y1 = -99; for (let j = 0; j < 3; j++) { const n = ix[i + j], m = move ? GROW * W.smooth(r[n], r[n] + .12, KEEP * 1.12) : 0, x = (p[n * 3] + q[n * 3] * m) * c + (p[n * 3 + 2] + q[n * 3 + 2] * m) * s, y = p[n * 3 + 1] + q[n * 3 + 1] * m; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } if (x1 - x0 < 1e-4 && y1 - y0 < 1e-4) continue; for (let b = Math.max(0, Math.floor((y0 - BOX.y0) / step - .05)); b <= Math.min(ROWS - 1, Math.floor((y1 - BOX.y0) / step + .05)); b++) { lo[v][b] = Math.min(lo[v][b], x0); hi[v][b] = Math.max(hi[v][b], x1) } } }
    add(g.far, false); add(g.leaf, true)
    for (let v = 0; v < VIEWS; v++) for (let j = 0; j <= ROWS; j++) { let a = 9, b = -9; for (const u of [v, (v + 1) % VIEWS]) for (const n of [j - 1, j]) if (n >= 0 && n < ROWS) { a = Math.min(a, lo[u][n]); b = Math.max(b, hi[u][n]) } if (a > b) a = b = 0; else { a -= .1; b += .1 } const o = ((k * (ROWS + 1) + j) * VIEWS + v) * 4; px[o] = Math.floor(W.clamp(a / BOX.r * .5 + .5, 0, 1) * 255); px[o + 1] = Math.ceil(W.clamp(b / BOX.r * .5 + .5, 0, 1) * 255) }
  })
  const t = new THREE.DataTexture(px, VIEWS, K * (ROWS + 1), THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t
}
function portraits(renderer, geos, tex, barks) {
  // One row at a time is drawn at twice the size with soft edges, and then copied across, so single sprays still show and the big sheet never needs four samples a pixel.
  const K = geos.length, BIG = 2, row = new THREE.WebGLRenderTarget(CELL[0] * VIEWS * BIG, CELL[1] * BIG, {count: 2, samples: 4, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter}), t = new THREE.WebGLRenderTarget(CELL[0] * VIEWS, CELL[1] * K, {count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter})
  for (const q of t.textures) { q.generateMipmaps = true; q.minFilter = THREE.LinearMipmapLinearFilter; q.anisotropy = 2 }
  const head = 'precision highp float;in vec3 position,normal,far;in vec2 uv;in float tone,rad;uniform mat4 viewMatrix,projectionMatrix;uniform float turn;out vec3 vN;out vec2 vUv;out float vS,vY;vec3 spin(vec3 p){float c=cos(turn),s=sin(turn);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}', out = 'layout(location=0) out vec4 A;layout(location=1) out vec4 B;precision highp float;'
  const mat = (vs, fs, uniforms) => new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: {turn: {value: 0}, ...uniforms}, vertexShader: head + vs, fragmentShader: 'precision highp float;' + out + 'in vec3 vN;in vec2 vUv;in float vS,vY;uniform sampler2D map;' + fs})
  // Stored as the square root of half the colour, which keeps the darks clean.
  const save = thru => `A=vec4(sqrt(clamp(c*.5,0.,1.)),1.);B=vec4(n.xz*.5+.5,${thru},1.);}`
  const wood = barks.map(({map, tint, sat, pale = 0}) => mat('void main(){vN=normal;vUv=uv;vS=tone;vY=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(spin(position),1.);}', `uniform vec3 tint;uniform float sat,pale;uniform sampler2D tNoise;${BARK}void main(){vec3 n=normalize(vN);vec3 c=barkTone(vUv*vec2(1.,1.35),vY)*min(vS,1.);c=mix(c*vec3(.42,.38,.33),c,smoothstep(-.05,.9,vY));${save('0.')}`, {map: {value: map}, tint: {value: new THREE.Vector3(...tint)}, sat: {value: sat}, pale: {value: pale}, tNoise: U.tNoise}))
  const leaf = mat(`void main(){vN=normal;vUv=uv;vS=tone;vY=position.y;vec3 p=position+far*${GROW.toFixed(3)}*smoothstep(rad,rad+.12,${(KEEP * 1.12).toFixed(4)});gl_Position=projectionMatrix*viewMatrix*vec4(spin(p),1.);}`, `void main(){vec4 t=texture(map,vUv);vec2 h=fract(floor(vUv*38.)*vec2(.754877,.569841));if(t.a<(vUv.x>.5&&vUv.y<.5?.34:.26)+.46*fract(h.x+h.y*7.))discard;vec3 n=normalize(vN),c=mix(vec3(dot(t.rgb,vec3(.3,.6,.1))),t.rgb,.74)*vS;${save('vUv.x<.5&&vUv.y>.5?.2:1.')}`, {map: {value: tex.atlas}})
  const cam = new THREE.OrthographicCamera(-BOX.r, BOX.r, BOX.y1, BOX.y0, .1, 60); cam.position.set(0, 0, 30); cam.updateMatrixWorld()
  const s = new THREE.Scene(), a = new THREE.Mesh(), b = new THREE.Mesh(); a.frustumCulled = b.frustumCulled = false; s.add(a, b)
  const copy = new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, depthTest: false, uniforms: {a: {value: row.textures[0]}, b: {value: row.textures[1]}, y: {value: 0}}, vertexShader: 'precision highp float;in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;' + out + 'uniform sampler2D a,b;uniform float y;void main(){ivec2 q=ivec2(gl_FragCoord.xy-vec2(0.,y))*2,r=ivec2(1,0);A=(texelFetch(a,q,0)+texelFetch(a,q+r,0)+texelFetch(a,q+r.yx,0)+texelFetch(a,q+r.xx,0))*.25;B=(texelFetch(b,q,0)+texelFetch(b,q+r,0)+texelFetch(b,q+r.yx,0)+texelFetch(b,q+r.xx,0))*.25;}'})
  const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), copy), sheet = new THREE.Scene(); tri.frustumCulled = false; sheet.add(tri)
  const old = renderer.getRenderTarget(), auto = renderer.autoClear, col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.autoClear = false; row.scissorTest = t.scissorTest = true
  geos.forEach((g, k) => {
    a.geometry = g.far; a.material = wood[g.kind]; b.geometry = g.leaf; b.material = leaf; row.scissor.set(0, 0, row.width, row.height); renderer.setRenderTarget(row); renderer.clear()
    for (let v = 0; v < VIEWS; v++) { a.material.uniforms.turn.value = leaf.uniforms.turn.value = v / VIEWS * Math.PI * 2; row.viewport.set(v * CELL[0] * BIG, 0, CELL[0] * BIG, CELL[1] * BIG); row.scissor.copy(row.viewport); renderer.setRenderTarget(row); renderer.render(s, cam) }
    copy.uniforms.y.value = k * CELL[1]; t.viewport.set(0, k * CELL[1], t.width, CELL[1]); t.scissor.copy(t.viewport); renderer.setRenderTarget(t); renderer.render(sheet, cam)
  })
  renderer.setRenderTarget(old); renderer.autoClear = auto; renderer.setClearColor(col, al); row.dispose(); copy.dispose(); return t.textures
}
const flatMaterial = ([A, B], edge, K) => material({
  lit: true, uniforms: {A: {value: A}, B: {value: B}, edge: {value: edge}}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: /* glsl */`in vec4 iA;in vec3 iB;uniform sampler2D edge;out vec3 vP;out vec4 vUv;out vec4 vH;flat out vec3 vSun,vE;out vec3 vW,vLm;out float vSv,vSl;flat out float vT,vSee;
  ${HOLD}
  ${WIND}
  void main(){
    vec2 to=cameraPosition.xz-iA.xz;float d=length(to);to/=max(d,.01);
    // The mirror in the lake only ever sees pictures. Up close, the real tree stands here instead.
    float see=reflecting>.5?1.:smoothstep(FLAT.x,FLAT.y,d);
    float a=atan(to.x,to.y)-iA.w,i=a/6.2831853*${VIEWS}.+${VIEWS}.,k=floor(i),f=i-k;
    vec2 e2=texelFetch(edge,ivec2(int(mod(k,${VIEWS}.)),int(iB.z)*${ROWS + 1}+int(position.z)),0).rg*2.-1.;float x=mix(e2.x,e2.y,position.x);
    vec3 p=vec3(to.y*x,0.,-to.x*x)*${BOX.r.toFixed(2)};p.y=position.y;vP=iA.xyz+p*iB.x+breeze(vec3(0.,p.y,0.),abs(x)*3.);
    vec2 c=vec2(clamp(x*.5+.5,.004,.996),(iB.z+uv.y)/${K}.);vUv=vec4((mod(k,${VIEWS}.)+c.x)/${VIEWS}.,(mod(k+1.,${VIEWS}.)+c.x)/${VIEWS}.,c.y,smoothstep(.32,.68,f));
    float q=cos(iA.w),s=sin(iA.w);vSun=vec3(sun.x*q-sun.z*s,sun.y,sun.x*s+sun.z*q);vec3 e=normalize(vec3(sun.x,0.,sun.z));vE=vec3(e.x*q-e.z*s,0.,e.x*s+e.z*q);
    vW=normalize(cameraPosition-vP);vec3 out_=normalize(vec3(p.x,1.2,p.z));vSv=pow(skyVis(vP),.72)*openSide(vP,out_);vSl=sunlight1(vP);vH=hazeAt(vP);vLm=lamps(vP,out_,.6);vT=iB.y;vSee=see;
    gl_Position=see<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: /* glsl */`in vec3 vP;in vec4 vUv,vH;flat in vec3 vSun,vE;in vec3 vW,vLm;in float vSv,vSl;flat in float vT,vSee;uniform sampler2D A,B;
  void main(){if(vP.y<clipY)discard;
    // Most of the time one picture is enough. Two are mixed only while the angle passes from one to the next.
    vec4 a=vUv.w<=0.?texture(A,vUv.xz):vUv.w>=1.?texture(A,vUv.yz):mix(texture(A,vUv.xz),texture(A,vUv.yz),vUv.w);float cut=mix(1.05,.42,vSee),al=clamp((a.a-cut)/max(fwidth(a.a),.16)+.5,0.,1.);if(al<.12)discard;
    vec3 b=(vUv.w<=0.?texture(B,vUv.xz):vUv.w>=1.?texture(B,vUv.yz):mix(texture(B,vUv.xz),texture(B,vUv.yz),vUv.w)).rgb/a.a,c=a.rgb/a.a;c*=c*2.;b.xy=b.xy*2.-1.;
    vec3 n=normalize(vec3(b.x,sqrt(max(0.,1.-dot(b.xy,b.xy)))*b.z,b.y));float thru=b.z*.75;
    c*=mix(vec3(.74+.52*vT),mix(vec3(.52,.62,.42),vec3(.86,.90,.56),vT),smoothstep(.1,.5,b.z));
    float sv=vSv,nl=max(dot(n,vSun),0.);vec3 sky=mix(horizon*.55,zenith*.9+horizon*.35,n.y*.5+.5)+glow*warm()*pow(max(dot(n,vE)*.6+.4,0.),2.);sky*=mix(vec3(1.10,1.02,.88),vec3(1.),sv*sv);
    vec3 col=c*((sky*sv+bounce*(1.-n.y*.6)*(.35+.65*sv))*1.05+vLm+sunCol*vSl*nl*.34+vec3(.88,1.14,.56)*sunCol*vSl*thru*(.065+.26*pow(max(dot(-vW,sun),0.),5.)));
    col=mix(col,dot(col,vec3(.25,.6,.15))*vec3(1.05,1.,.92),.38*smoothstep(.4,.1,b.z));outColor=vec4(film(mix(col,vH.rgb,vH.a)),al);}`
})

/** Which distant trees show from each post along the way, worked out beforehand by tools/seen.mjs. */
function sightings(n, sum) {
  const d = new DataView(seen.buffer, seen.byteOffset), posts = [], count = seen.length > 12 ? d.getUint32(8, true) : 0, row = Math.ceil(n / 8)
  if (!count || d.getUint32(0, true) !== n || d.getUint32(4, true) !== sum) { console.info('Trees have moved since data/seen.bin was made, so every tree is drawn.'); return null }
  for (let i = 0; i < count; i++) posts.push({x: d.getFloat32(12 + i * 8, true), z: d.getFloat32(16 + i * 8, true), water: d.getUint16(12 + count * 8 + i * 2, true), bits: [0, 1].map(k => seen.subarray(12 + count * 10 + (i * 2 + k) * row, 12 + count * 10 + (i * 2 + k + 1) * row))})
  return posts
}
const PAPER = 8, GUM = 3, ROUND = 2, CLEAR = 2, MOST = 9000 // paperbarks, gums, domes down to the grass, and domes on a trunk
export class Forest {
  constructor(renderer, tex, scene, shadow, mirror) {
    this.shadow = shadow; this.reach = 9; this.trees = []; this.extra = []; this.beyond = []
    const look = [{map: tex.paperbark, tint: [1.30, 1.27, 1.17], sat: .12}, {map: tex.gumbark, tint: [6.35, 6.3, 5.85], sat: .08, pale: 1}, {map: tex.paperbark, tint: [.86, .82, .74], sat: .18}]; look.push(look[2])
    const bark = look.map(b => barkMaterial(b.map, tex.bark_n, b.tint, b.sat, .05, false, b.pale)), thin = look.map(b => barkMaterial(b.map, tex.bark_n, b.tint, b.sat, .05, true, b.pale)), leaves = leafMaterial(tex.atlas), dw = depthMaterial(), dl = depthMaterial(tex.atlas)
    const geos = this.geos = Array.from({length: PAPER + GUM + ROUND + CLEAR}, (_, k) => { const kind = k < PAPER ? 0 : k < PAPER + GUM ? 1 : k < PAPER + GUM + ROUND ? 2 : 3, sk = skeleton(kind, k + 1, k === PAPER + GUM - 1 ? {stems: 4, tilt: .26, r: .15} : {}), m = meshes(sk, tex.atlas.userData.cut, tex.atlas.userData.solid); return {kind, wood: sk.wood, near: geometry(m.near), far: geometry(m.far), leaf: geometry(m.leaf), thin: geometry(m.thin)} })
    this.kinds = geos.map(g => {
      const k = g.kind > 1, o = {near: new Batch(g.near, bark[g.kind], 80, 1, k), full: new Batch(g.leaf, leaves, 80, 1, k), far: new Batch(g.far, thin[g.kind], 160, 1, k), some: new Batch(g.thin, leaves, 90, 1, k), few: new Batch(g.thin, leaves, 120, 1, k), sw: new Batch(g.far, dw, 700), sl: new Batch(g.thin, dl, 700, .35)}
      scene.add(o.near.mesh, o.far.mesh, o.full.mesh, o.some.mesh, o.few.mesh); shadow.scene.add(o.sw.mesh, o.sl.mesh); return o
    })
    // Every tree also has a picture, cut to its outline in eight bands, so light and haze can change with height.
    const p = [], n = [], uv = [], idx = []; for (let j = 0; j <= ROWS; j++) for (const x of [0, 1]) { p.push(x, BOX.y0 + (BOX.y1 - BOX.y0) * j / ROWS, j); n.push(0, 1, 0); uv.push(x, .003 + j / ROWS * .994) } for (let j = 0; j < ROWS; j++) idx.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2)
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
    this.flat = new Batch(g, flatMaterial(portraits(renderer, geos, tex, look), outlines(geos), geos.length), MOST); scene.add(this.flat.mesh)
    // The lake mirrors pictures only, near trees included, so it has a list of its own.
    this.still = new Batch(g, this.flat.mesh.material, MOST); this.still.mesh.layers.set(mirror); scene.add(this.still.mesh)
    this.materials = {bark, leaves, dw, dl}; this.pale = barkMaterial(tex.sand, tex.sand_n, [.74, .72, .70], .8, .1)
  }
  /** Puts the trees of one stretch in the ground. */
  plant(list, far = []) {
    const R = random(5); this.extra = []; this.beyond = far; THIN.value = W.lerp(.02, .085, W.smooth(500, 1500, list.length))
    for (const o of this.kinds) for (const [b, d] of [[o.some, SIMPLE], [o.few, SPARSE]]) b.share(share(d))
    this.trees = list.map((t, i) => {
      const k = t.kind === 3 ? PAPER + GUM + ROUND + Math.floor(R() * CLEAR) : t.kind === 2 ? PAPER + GUM + Math.floor(R() * ROUND) : t.kind ? PAPER + Math.floor(R() * GUM) : Math.floor(R() * PAPER)
      // Trees a few metres back lean over the trail and close above it. The nearest ones lean away, clear of runners.
      let rot = R() * 6.283
      const d = pathDistance(t.x, t.z)
      if (d < 7) { const e = .8, gx = pathDistance(t.x + e, t.z) - pathDistance(t.x - e, t.z), gz = pathDistance(t.x, t.z + e) - pathDistance(t.x, t.z - e); if (Math.hypot(gx, gz) > .1) rot = (d < 3.6 ? Math.atan2(-gz, gx) : Math.atan2(gz, -gx)) + (R() - .5) * 1.1 }
      let clip = null; if (t.kind > 1 && d < 7.5) { const e = .8, gx = pathDistance(t.x - e, t.z) - pathDistance(t.x + e, t.z), gz = pathDistance(t.x, t.z - e) - pathDistance(t.x, t.z + e), l = Math.hypot(gx, gz); if (l > .3) clip = [gx / l, gz / l, d] }
      return {...t, clip, y: height(t.x, t.z) - .04, k, rot, s: t.h / 9.6, tint: R() * (t.kind > 1 ? .5 : 1), r: t.h * .6, across: this.shadow.across(t.x, t.z), path: d, i, d: 0}
    })
    this.sum = this.trees.reduce((s, t) => (s * 31 + Math.round(t.x * 100) * 7 + Math.round(t.z * 100)) >>> 0, 7); this.known = sightings(this.trees.length, this.sum); if (list.length > MOST) console.warn('More trees than the sheet holds', list.length)
  }
  /** Every limb of the trees near the trail, as points in the world. The bridge adds its own trees to `extra`. */
  limbs() {
    return this.trees.filter(t => t.path < 9).flatMap(t => { const c = Math.cos(t.rot), z = Math.sin(t.rot), k = t.s; return this.geos[t.k].wood.map(w => w.pts.map(({p, r}) => { let x = (p[0] * c + p[2] * z) * k, y = p[1] * k, q = (-p[0] * z + p[2] * c) * k; if (t.clip) { const [a, b, d] = t.clip, over = Math.min(2.3, d - .35) - d + x * a + q * b; if (over > 0) { const f = over * .93 * W.smooth(3.7, 2.7, y); x -= a * f; q -= b * f } } return [x + t.x, y + t.y, q + t.z, r * k] })) }).concat(this.extra)
  }
  here(x, z) { return this.known?.filter(p => Math.hypot(p.x - x, p.z - z) < 7) ?? [] }
  /** Whether water shows in some direction between two headings, or null where that was not worked out. */
  water(x, z, from, to) { const near = this.here(x, z); if (!near.length) return null; const w = near.reduce((s, p) => s | p.water, 0), k = Math.PI / 8; for (let i = Math.floor(from / k); i <= Math.floor(to / k); i++) if (w >> (i % 16 + 16) % 16 & 1) return true; return false }
  /** Sorts what this view can see, nearest first, so the far wood is mostly hidden before it is painted. None of this changes the picture. */
  update(cam, mirrored = true) {
    const f = this.frustum ??= new THREE.Frustum(), m = this.m ??= new THREE.Matrix4(), s = this.sphere ??= new THREE.Sphere(); f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    for (const o of this.kinds) { o.near.reset(); o.full.reset(); o.far.reset(); o.some.reset(); o.few.reset() } this.flat.reset(); this.still.reset()
    const {x, z} = cam.position, seen = this.seen ??= [], near = this.here(x, z), shows = (t, k) => t.d < FLAT[3] || !near.length || near.some(p => p.bits[k][t.i >> 3] >> (t.i & 7) & 1), ahead = [0, 1, 5]; seen.length = 0 // left, right and behind: the lake needs the tops of trees that the view does not
    for (const t of this.trees) { t.d = Math.hypot(t.x - x, t.z - z); s.center.set(t.x, t.h * .5, t.z); s.radius = t.r + 1; if (ahead.every(i => f.planes[i].distanceToPoint(s.center) > -s.radius)) seen.push(t) }
    seen.sort((a, b) => a.d - b.d)
    for (const t of seen) {
      const o = this.kinds[t.k], put = b => b.push(t.x, t.y, t.z, t.rot, t.s, t.tint, 0, t.clip)
      if (t.d < SIMPLE + 1.2) { put(o.near); put(o.full) } else if (t.d < FLAT[3] + 1) { put(o.far); put(t.d < SPARSE + 1.2 ? o.some : o.few) }
      if (t.d > FLAT[0] - 1.2 && shows(t, 0)) this.flat.push(t.x, t.y, t.z, t.rot, t.s, t.tint, t.k)
      if (mirrored && shows(t, 1)) this.still.push(t.x, t.y, t.z, t.rot, t.s, t.tint, t.k)
    }
    // Past the edge of the maps every tree is only a picture. They stay in the order they came, nearest to the trail first.
    for (const t of this.beyond) { s.center.set(t.x, t.h * .5, t.z); s.radius = t.h * .7; if (ahead.every(i => f.planes[i].distanceToPoint(s.center) > -s.radius)) { this.flat.push(t.x, t.y, t.z, t.rot, t.s, t.tint, t.k); if (mirrored && t.near) this.still.push(t.x, t.y, t.z, t.rot, t.s, t.tint, t.k) } }
    for (const o of this.kinds) { o.near.flush(); o.full.flush(); o.far.flush(); o.some.flush(); o.few.flush() } this.flat.flush(); this.still.flush()
  }
  /** Trees that can throw a shadow into one strip of the shadow sheet. */
  cast(a, b) {
    for (const o of this.kinds) { o.sw.reset(); o.sl.reset() }
    for (const t of this.trees) if (t.path < this.reach && t.across > a - 5 && t.across < b + 5) { const o = this.kinds[t.k]; o.sw.push(t.x, t.y, t.z, t.rot, t.s, t.tint); o.sl.push(t.x, t.y, t.z, t.rot, t.s, t.tint) }
    for (const o of this.kinds) { o.sw.flush(); o.sl.flush() }
  }
}
