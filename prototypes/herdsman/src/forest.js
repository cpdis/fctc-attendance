// Draws every tree of the lake. They are all there from the start, so none ever loads. How much of each is drawn depends only on how far away it is, worked
// out afresh for each frame in the vertex programs, so nothing pops in, blinks or swaps as you run.
import * as THREE from 'three'
import * as W from './world.js'
import {COLS, ROWS, T, X0, Z0, clamp, lerp, random, smooth} from './world.js'
import {CORNER, FINISH, PIXEL, U, across, material, toward, upLight} from './light.js'
import {meshes, skeleton} from './grow.js'

// Metres from the eye. Near limbs have turned into far limbs by SIMPLE. Between FLAT[0] and FLAT[3] a tree hands over to a picture of itself.
// Nearer than CUT leaves are cut close to their outline, which is worth its corners only while they cover many dots.
const SIMPLE = 11.5, CUT = 8.5, SPARSE = 27, FLAT = [34, 40, 41, 47]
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
// A tree placed by hand never hands over to a picture. At the bridge they are single meshes (iB.z of 1), so their distance is taken from the bridge; the rest (iB.z of 2, or of 3 with a trunk just as thick as it is drawn) stand on their own spot.
float away(){return iB.z>1.5?min(distance(iA.xz,cameraPosition.xz),30.):iB.z>.5?clamp(length(cameraPosition.xz-vec2(7.,2.))-14.,0.,30.):distance(iA.xz,cameraPosition.xz);}
vec3 spin(vec3 p){float c=cos(iA.w),s=sin(iA.w);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
// A dome beside the trail is kept clipped like a hedge: what would hang over it is pressed back to a leafy face, up to head height. iC is the way to the trail and how far off it is.
vec3 clipped(vec3 q){float lim=min(2.3,iC.z-.35),over=lim-iC.z+dot(q.xz,iC.xy);return iC.z>0.&&over>0.?-vec3(iC.x,0.,iC.y)*over*.93*smoothstep(3.7,2.7,q.y):vec3(0.);}
${WIND}
// No two trunks are as thick as each other: most are slim, a few stout. Limbs go with their trunk, and a tall tree is slimmer for its height. The number is a dice thrown by where the tree stands.
float girth(){if(iB.z>.5&&iB.z<1.5||iB.z>2.5)return 1.;float h=fract(sin(dot(floor(iA.xz*8.),vec2(12.9898,78.233)))*43758.5453);return (.55+.95*h*h*h)*min(1.,inversesqrt(iB.x));}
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
      'float r=rad*girth()*(1.-smoothstep(FLAT.z,FLAT.w,d)),w=max(r,d*pix*.55/iB.x);vA=clamp(r/w,0.,1.);place(position+normal*(w-rad),normal,1.);' : 'float g=girth(),r=rad*g,t=smoothstep(SIMPLE-4.,SIMPLE,d),w=max(r,d*pix*.55/iB.x)*t;vA=rad>0.&&w>r?r/w:1.;vNear=smoothstep(SIMPLE,SIMPLE-3.5,d);place(mix(position,far,t)+normal*(rad>0.?max(0.,w-r)+r-rad:rad*(1.-g)*(1.-t)),normal,1.);'}
    corner(vP);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: `in vec3 vP,vN;in vec2 vUv;in float vS,vT,vUp;${distant ? 'in float vA;' : 'in float vA,vNear;'}${PIXEL}uniform sampler2D map,nmap;uniform vec3 tint;uniform float sat,pale;${BARK}
  void main(){if(vA<.06)discard;
    vec3 n=normalize(vN),t=normalize(cross(vec3(0,1,0)+n.yzx*.01,n)),b=cross(n,t);
    vec3 m=texture(nmap,vUv*vec2(1.,1.35)).xyz*2.-1.;n=normalize(n+(t*m.x+b*m.y)*(pale>0.?mix(.9,.18,smoothstep(2.6,4.2,vUp)):.9));
    vec3 alb=barkTone(vUv*vec2(1.,1.35),vUp)*(.74+.52*vT);
    alb=mix(alb*vec3(.42,.38,.33),alb,smoothstep(-.05,.9,min(vUp,vP.y))); // darker down at the foot, or where it stands in the water
    vec3 col=shadeFast(alb,n,vP,min(vS,1.),${distant ? 'sunlight1(vP)' : 'vNear>=1.?sunlight4(vP,normalize(vN),vBase,1.):vNear>0.?mix(sunlight1(vP),sunlight4(vP,normalize(vN),vBase,1.),vNear):sunlight1(vP)'},${gloss.toFixed(2)});col=mix(col,dot(col,vec3(.25,.6,.15))*vec3(1.05,1.,.92),.38);${FINISH}outColor.a=vA;}`
})
// How fast leaves thin out with distance. A wood hides it, a tree on its own does not, so every tree knows how many stand round it.
const THIN = [.02, .085], CROWD = .45 // iB.z runs from 0 for a tree on its own to CROWD in a wood
const share = (d, crowd) => Math.min(1, 1.14 / Math.pow(1 + Math.max(0, d - 10) * lerp(...THIN, crowd / CROWD), 1.1) + .02)
// Leaves: a card shrinks to nothing as its turn comes, and the ones that stay grow to fill the gap.
export const leafMaterial = map => material({
  lit: true, uniforms: {map: {value: map}}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: `${PLACE}
  in vec3 face;out vec3 vL;out vec4 vH;out float vF;flat out float vIn;
  void main(){float d=away(),gone=iB.z>.5?0.:smoothstep(FLAT.z,FLAT.w,d),thin=iB.z>.5?.06:mix(${THIN[0]},${THIN[1]},iB.z*${(1 / CROWD).toFixed(4)}),keep=1./pow(1.+max(0.,d-10.)*thin,1.1),k=smoothstep(rad,rad+.12,keep*1.12*(1.-gone));vIn=dot(far,far)<1e-6?1.:0.;vF=1.;
    vec3 c=spin(position*iB.x);c+=clipped(c)+iA.xyz;float eye=distance(c,cameraPosition),path=eye>150.?12.75:texture(tPlace,mapUV(c)).r*12.75;
    // Nothing hangs in the runner's face: a spray that comes too near, or that hangs low over the trail, draws back into its twig. It never turns to glass.
    k*=smoothstep(.75,1.8,eye)*(iC.z>0.?1.:mix(1.,smoothstep(1.,2.1,path),smoothstep(3.7,2.8,c.y)));
    // A spray is flat, and seen from its edge it would be one long smear, or crumbs. So as it turns its edge to you it draws back whole, and the ones behind it show.
    k*=smoothstep(.17,.30,abs(dot(spin(face),cameraPosition-c))/max(eye,1e-3));
    if(k<=.004&&vIn<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 card=spin(far*iB.x)*min(2.15,inversesqrt(keep))*k,q=c+card;
    vN=spin(normal);vP=q+breeze(position,length(position.xz))+vec3(sin(time*2.3+position.x*3.+iA.z),sin(time*2.9+position.z*4.),cos(time*2.1+position.y*3.))*(.008+.045*length(card));vUv=uv;vS=tone;vT=iB.y;vUp=0.;
    // Light and haze change slowly across a card, so its corners are enough.
    // Farther off a card is lit by the light at its middle: it is drawn with fewer corners there, and must not change as they go.
    vec3 lit=mix(vP,c,smoothstep(5.,${CUT.toFixed(1)},d)),v=normalize(cameraPosition-vP),n=normalize(vN);float thru=uv.x<.5&&uv.y>.5?.15:.75;vL=lightOn(n,v,skyShare(vP,n,vS,thru),vS,mix(farSun(lit),sunlight1(lit),.78),thru)+lamps(vP,n,thru);vH=hazeAt(vP);
    // The dark inside of a billow goes before the leaves that hide it do, up close and again where the picture takes over.
    if(vIn>.5)vF=smoothstep(1.6,3.4,length(vP-cameraPosition))*(iC.z>0.?1.:mix(1.,smoothstep(1.9,3.4,path),smoothstep(4.6,3.2,vP.y)))*(iB.z>.5?1.:smoothstep(FLAT.y+2.,FLAT.y,d));
    gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: `in vec3 vP,vN,vL;in vec4 vH;in vec2 vUv;in float vS,vT,vF;flat in float vIn;uniform sampler2D map;
  void main(){
    vec4 t=texture(map,vUv);vec2 q=vUv*vec2(textureSize(map,0));float soft=max(fwidth(t.a),.08),lod=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));if(vIn<.5&&t.a<.02)discard; // more than half of a spray is air: be done with that first
    // Close leaves have crisp edges. Farther ones thin out into a veil, as needles do.
    float a=clamp((t.a-.45)/soft+.5,0.,1.);a=mix(a,t.a*1.05,smoothstep(.6,2.4,lod));if(vUv.x<.5&&vUv.y>.5)a*=smoothstep(2.6,1.4,lod);float leafy=1.;
    if(vIn>.5){vec3 w=abs(vN);vec2 c=w.y>.6?vP.xz:w.x>w.z?vP.zy:vP.xy;float q=texture(tNoise,c*1.9).b*.55+texture(tNoise,c*.61).g*.45,near=smoothstep(.10,.03,length(fwidth(c))),e=mix(q,texture(tNoise,c*4.3).r,.55*near);
      // Its edge is eaten away in clumps the size of leaves, or it would stand in the crown as a smooth black ball against the sky.
      float rim=smoothstep(.88,.30,abs(dot(normalize(vN),normalize(cameraPosition-vP))));a=clamp((e+vF*1.5-1.05-rim*1.02)/.12,0.,1.);leafy=mix(2.1,.2+6.5*e*e*e+2.*e*e,near);
      // From a few steps away it is leaves too: two layers of the same sprays that hang in front of it, the back one in the dark.
      float by=smoothstep(.022,.008,length(fwidth(c)));if(by>0.){vec2 g=c*1.15,h=c.yx*vec2(1.5,-1.5)+.37;vec4 s=textureGrad(map,fract(g)*.38+.06,dFdx(g)*.38,dFdy(g)*.38),r=textureGrad(map,fract(h)*.38+.06,dFdx(h)*.38,dFdy(h)*.38);t.rgb=mix(t.rgb,mix(mix(t.rgb*.16,r.rgb*.5,r.a),s.rgb*1.15,s.a),by);leafy=mix(leafy,1.25,by);}}
    // Far off a spray is a veil, and a veil hides nothing: every spray behind it is painted too, in full, though little of it shows. So the thick of a spray is closed, and hides what is behind it. Its feathered edge stays as it was, and no dot is lost.
    if(vIn<.5)a=mix(a,max(a,smoothstep(.45,.7,a)),smoothstep(.6,2.4,lod));
    if(a<.12)discard;
    // The light and dark painted into a spray is sun on it. Before the sun is up leaves differ far less from one another.
    if(vIn<.5)t.rgb*=1.+max(.55*smoothstep(.035,-.02,sun.y),vUv.x>.5&&vUv.y<.5?.30:.12)*(.11/max(dot(t.rgb,vec3(.3,.6,.1)),.03)-1.);
    vec3 alb=mix(vec3(dot(t.rgb,vec3(.3,.6,.1))),t.rgb,.74)*mix(vec3(.52,.62,.42),vec3(.86,.90,.56),vT)*leafy;
    outColor=vec4(film(mix(olive(alb*vL,.42),vH.rgb,vH.a)),a);}`
})
export const depthMaterial = map => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: {...U, map: {value: map}}, side: THREE.DoubleSide,
  vertexShader: `precision highp float;uniform mat4 viewMatrix,projectionMatrix;uniform vec3 cameraPosition;uniform float time;in vec3 position,normal;in vec2 uv;\n${PLACE}
  void main(){vec3 p=position;${map ? 'p+=far*1.32*(1.-smoothstep(.46,.5,rad));' : 'p+=normal*rad*(girth()-1.);'}place(p,normal,0.);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragmentShader: `precision highp float;in vec3 vP,vN;in vec2 vUv;in float vS,vT;out vec4 o;uniform sampler2D map;void main(){${map ? 'if(texture(map,vUv).a<.5)discard;' : ''}o=vec4(1.);}`
})
export function geometry(m) {
  const g = new THREE.BufferGeometry(), a = (k, v, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); a('position', m.p, 3); a('normal', m.n, 3); a('uv', m.uv, 2); a('tone', m.a, 1); a('far', m.q, 3); if (m.r) a('rad', m.r, 1); if (m.f) g.setAttribute('face', new THREE.Int8BufferAttribute(Int8Array.from(m.f, v => Math.round(v * 127)), 4, true)); g.setIndex(m.i); g.userData.first = m.first ?? 0
  return g
}
/** An instanced batch whose list of instances is rewritten as the view moves. */
export class Batch {
  constructor(geo, mat, max, share = 1, clip = false, like = null) {
    this.max = max; if (like) { this.a = like.a; this.b = like.b; this.c = like.c; this.like = like } else this.lists(max, clip)
    this.geo = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) this.geo.setAttribute(k, geo.attributes[k]); this.geo.setIndex(geo.index); this.first = geo.userData.first ?? 0; if (share < 1) this.share(share)
    this.geo.setAttribute('iA', this.a); this.geo.setAttribute('iB', this.b); if (this.c) this.geo.setAttribute('iC', this.c); this.geo.instanceCount = 0
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.n = 0
  }
  lists(max, clip) {
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.c = clip ? new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3) : null; this.c?.setUsage(THREE.DynamicDrawUsage)
    this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage)
  }
  /** Draws only the first part of the leaves, and always all of what stands before them in the list. */
  share(k) { const n = this.geo.index.count - this.first; this.geo.drawRange.start = 0; this.geo.drawRange.count = this.first + Math.ceil(n / 3 * Math.min(1, k)) * 3 }
  reset() { this.n = 0 }
  push(x, y, z, rot, scale, tint, extra = 0, cx = 0, cz = 0, off = 0) {
    if (this.n >= this.max) return; const i = this.n++, a = this.a.array, b = this.b.array, j = i * 3; a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = rot; b[j] = scale; b[j + 1] = tint; b[j + 2] = extra
    if (this.c) { const c = this.c.array; c[j] = cx; c[j + 1] = cz; c[j + 2] = off }
  }
  flush() {
    if (this.like) this.n = this.like.n; this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (!this.n || this.like) return
    fresh(this.a, this.n); fresh(this.b, this.n); if (this.c) fresh(this.c, this.n)
  }
}
/** A few great trees of one shape, that never turn into pictures: near ones whole, and the others with fewer corners. `look(eye)` sorts them out as you move. */
export class Stand {
  constructor(m, bark, thin, leaves, list, home, limbs) {
    this.limbs = limbs // past 150 m only this share of the wood is drawn: the limbs, if they come first, and none of the twigs among the leaves
    const box = new THREE.Box3(); this.list = list; for (const t of list) box.expandByPoint(new THREE.Vector3(t.x, t.y + 4, t.z)); this.x = 1e6; this.z = 0
    this.all = [[m.near, bark, 0, SIMPLE + 1.2], [m.far, thin, SIMPLE + 1.2, 1e9], [m.leaf, leaves, 0, CUT + 1.2], [m.thin, leaves, CUT + 1.2, 1e9]].map(([g, mat, from, to], i) => { const b = new Batch(geometry(g), mat, list.length); b.from = from; b.to = to; b.leafy = i > 1; b.geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); b.geo.boundingSphere.radius += 9 * Math.max(1, ...list.map(t => t.s)); b.mesh.frustumCulled = true; home.add(b.mesh); return b })
  }
  look({x, z}) {
    if (Math.hypot(x - this.x, z - this.z) < .5) return; this.x = x; this.z = z
    for (const b of this.all) { let near = 1e9; b.reset(); for (const t of this.list) { const d = Math.hypot(t.x - x, t.z - z); if (d < b.from || d >= b.to) continue; near = Math.min(near, d); b.push(t.x, t.y, t.z, t.rot, t.s, t.tint, t.stout ? 3 : 2) } if (b.leafy) b.share(Math.min(1, 1.14 / Math.pow(1 + clamp(near - 12, 0, 20) * .06, 1.1) + .02)); else if (this.limbs) b.share(near > 150 ? this.limbs : 1); b.flush() }
  }
}
const fresh = (t, n) => { if (!t.updateRanges.length) t.addUpdateRange(0, 0); t.updateRanges[0].start = 0; t.updateRanges[0].count = n * t.itemSize; t.needsUpdate = true }

// ---------------------------------------------------------------- pictures of whole trees, for the distance
const VIEWS = 8, CELL = [176, 224], BOX = {r: 5.6, y0: -.45, y1: 10.2}, BANDS = 8, FEW = 2 // bands from the foot to the top of a picture, and of one far away
/** How much room the picture of one tree needs: every tree has its own frame, so none loses its top and no small one wastes the sheet. In steps of 10 cm, which is how the frame is kept. */
function frame(leaf, wood) {
  let r = 0, y1 = 0; const p = leaf.attributes.position.array, q = leaf.attributes.far.array, w = wood.attributes.position.array
  for (let i = 0; i < p.length; i += 3) { r = Math.max(r, Math.hypot(p[i] + q[i], p[i + 2] + q[i + 2])); y1 = Math.max(y1, p[i + 1] + q[i + 1]) }
  for (let i = 0; i < w.length; i += 3) { r = Math.max(r, Math.hypot(w[i], w[i + 2])); y1 = Math.max(y1, w[i + 1]) }
  return {r: Math.ceil((r + .12) * 10) / 10, y1: Math.ceil((y1 + .12) * 10) / 10}
}
/** How far each tree reaches to either side, height by height and view by view, so its picture is cut close and little empty air is painted. The rows for near pictures come first, then those for far ones. */
function outlines(geos) {
  const K = geos.length, px = new Uint8Array(VIEWS * K * (BANDS + FEW + 2) * 4)
  geos.forEach((g, k) => {
    const step = (g.box.y1 - BOX.y0) / BANDS, lo = Array.from({length: VIEWS}, () => new Float32Array(BANDS).fill(9)), hi = Array.from({length: VIEWS}, () => new Float32Array(BANDS).fill(-9))
    const add = (g, move) => { const p = g.attributes.position.array, q = g.attributes.far.array, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) for (let v = 0; v < VIEWS; v++) { const a = v / VIEWS * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let x0 = 9, x1 = -9, y0 = 99, y1 = -99; for (let j = 0; j < 3; j++) { const n = ix[i + j], m = move ? 1 : 0, x = (p[n * 3] + q[n * 3] * m) * c + (p[n * 3 + 2] + q[n * 3 + 2] * m) * s, y = p[n * 3 + 1] + q[n * 3 + 1] * m; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } if (x1 - x0 < 1e-4 && y1 - y0 < 1e-4) continue; for (let b = Math.max(0, Math.floor((y0 - BOX.y0) / step - .05)); b <= Math.min(BANDS - 1, Math.floor((y1 - BOX.y0) / step + .05)); b++) { lo[v][b] = Math.min(lo[v][b], x0); hi[v][b] = Math.max(hi[v][b], x1) } } }
    add(g.far, false); add(g.leaf, true)
    for (const [first, count] of [[k * (BANDS + 1), BANDS], [K * (BANDS + 1) + k * (FEW + 1), FEW]]) for (let v = 0; v < VIEWS; v++) for (let j = 0; j <= count; j++) {
      let a = 9, b = -9; const m = BANDS / count; for (const u of [v, (v + 1) % VIEWS]) for (let n = Math.max(0, (j - 1) * m); n < Math.min(BANDS, (j + 1) * m); n++) { a = Math.min(a, lo[u][n]); b = Math.max(b, hi[u][n]) } if (a > b) a = b = 0; else { a -= .1; b += .1 }
      const o = ((first + j) * VIEWS + v) * 4; px[o] = Math.floor(clamp(a / g.box.r * .5 + .5) * 255); px[o + 1] = Math.ceil(clamp(b / g.box.r * .5 + .5) * 255); px[o + 2] = Math.round(g.box.r * 10); px[o + 3] = Math.round(g.box.y1 * 10)
    }
  })
  const t = new THREE.DataTexture(px, VIEWS, K * (BANDS + FEW + 2), THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t
}
function portraits(renderer, geos, tex, barks) {
  // One row at a time is drawn at twice the size with soft edges, and then copied across, so single sprays still show and the big sheet never needs four samples a pixel.
  const K = geos.length, BIG = 2, row = new THREE.WebGLRenderTarget(CELL[0] * VIEWS * BIG, CELL[1] * BIG, {count: 2, samples: 4, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter}), t = new THREE.WebGLRenderTarget(CELL[0] * VIEWS, CELL[1] * K, {count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter})
  for (const q of t.textures) { q.generateMipmaps = true; q.minFilter = THREE.LinearMipmapLinearFilter; q.anisotropy = 2 }
  const head = 'precision highp float;in vec3 position,normal,far;in vec2 uv;in float tone,rad;uniform mat4 viewMatrix,projectionMatrix;uniform float turn;out vec3 vN;out vec2 vUv;out float vS,vY;vec3 spin(vec3 p){float c=cos(turn),s=sin(turn);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}', out = 'layout(location=0) out vec4 A;layout(location=1) out vec4 B;precision highp float;'
  const mat = (vs, fs, uniforms) => new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: {turn: {value: 0}, ...uniforms}, vertexShader: head + vs, fragmentShader: 'precision highp float;' + out + 'in vec3 vN;in vec2 vUv;in float vS,vY;uniform sampler2D map;' + fs})
  // Stored as the square root of half the colour, which keeps the darks clean.
  const save = thru => `A=vec4(sqrt(clamp(c*.5,0.,1.)),1.);B=vec4(n.xz*.5+.5,${thru},1.);}`
  const wood = barks.map(({map, tint, sat, pale = 0}) => mat('void main(){vN=normal;vUv=uv;vS=tone;vY=position.y;gl_Position=projectionMatrix*(viewMatrix*vec4(spin(position+normal*max(-rad*.17,.026-rad)),1.));}', `uniform vec3 tint;uniform float sat,pale;uniform sampler2D tNoise;${BARK}void main(){vec3 n=normalize(vN);vec3 c=barkTone(vUv*vec2(1.,1.35),vY)*min(vS,1.);c=mix(c*vec3(.42,.38,.33),c,smoothstep(-.05,.9,vY));${save('0.')}`, {map: {value: map}, tint: {value: new THREE.Vector3(...tint)}, sat: {value: sat}, pale: {value: pale}, tNoise: U.tNoise}))
  const leaf = mat(`void main(){vN=normal;vUv=uv;vS=tone;vY=position.y;vec3 p=position+far*1.;gl_Position=projectionMatrix*(viewMatrix*vec4(spin(p),1.));}`, `void main(){vec4 t=texture(map,vUv,-2.);if(t.a<.42)discard;vec3 n=normalize(vN),c=mix(vec3(dot(t.rgb,vec3(.3,.6,.1))),t.rgb,.74)*vS;${save('vUv.x<.5&&vUv.y>.5?.2:1.')}`, {map: {value: tex.atlas}})
  const cam = new THREE.OrthographicCamera(-BOX.r, BOX.r, BOX.y1, BOX.y0, .1, 60); cam.position.set(0, 0, 30); cam.updateMatrixWorld()
  const s = new THREE.Scene(), a = new THREE.Mesh(), b = new THREE.Mesh(); a.frustumCulled = b.frustumCulled = false; s.add(a, b)
  const copy = new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, depthTest: false, uniforms: {a: {value: row.textures[0]}, b: {value: row.textures[1]}, y: {value: 0}}, vertexShader: 'precision highp float;in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;' + out + 'uniform sampler2D a,b;uniform float y;void main(){ivec2 q=ivec2(gl_FragCoord.xy-vec2(0.,y))*2,r=ivec2(1,0);A=(texelFetch(a,q,0)+texelFetch(a,q+r,0)+texelFetch(a,q+r.yx,0)+texelFetch(a,q+r.xx,0))*.25;B=(texelFetch(b,q,0)+texelFetch(b,q+r,0)+texelFetch(b,q+r.yx,0)+texelFetch(b,q+r.xx,0))*.25;}'})
  const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), copy), sheet = new THREE.Scene(); tri.frustumCulled = false; sheet.add(tri)
  const old = renderer.getRenderTarget(), auto = renderer.autoClear, col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.autoClear = false; row.scissorTest = t.scissorTest = true
  geos.forEach((g, k) => {
    cam.left = -g.box.r; cam.right = g.box.r; cam.top = g.box.y1; cam.updateProjectionMatrix(); a.geometry = g.far; a.material = wood[g.kind]; b.geometry = g.leaf; b.material = leaf; row.scissor.set(0, 0, row.width, row.height); renderer.setRenderTarget(row); renderer.clear()
    for (let v = 0; v < VIEWS; v++) { a.material.uniforms.turn.value = leaf.uniforms.turn.value = v / VIEWS * Math.PI * 2; row.viewport.set(v * CELL[0] * BIG, 0, CELL[0] * BIG, CELL[1] * BIG); row.scissor.copy(row.viewport); renderer.setRenderTarget(row); renderer.render(s, cam) }
    copy.uniforms.y.value = k * CELL[1]; t.viewport.set(0, k * CELL[1], t.width, CELL[1]); t.scissor.copy(t.viewport); renderer.setRenderTarget(t); renderer.render(sheet, cam)
  })
  renderer.setRenderTarget(old); renderer.autoClear = auto; renderer.setClearColor(col, al); row.dispose(); copy.dispose(); return t.textures
}
const flatMaterial = ([A, B], edge, K) => material({
  lit: true, uniforms: {A: {value: A}, B: {value: B}, edge: {value: edge}}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: /* glsl */`in vec4 iA;in vec3 iB;uniform sampler2D edge;out vec3 vP;out vec4 vUv;out vec4 vH;flat out vec3 vSun,vE;out vec3 vW,vLm;out float vSv,vSl;flat out float vT,vSee;flat out vec2 vG;
  ${HOLD}
  ${WIND}
  void main(){
    vec2 to=cameraPosition.xz-iA.xz;float d=length(to);to/=max(d,.01);
    // The mirror in the lake only ever sees pictures. Up close, the real tree stands here instead.
    float see=reflecting>.5?1.:smoothstep(FLAT.x,FLAT.y,d);
    float a=atan(to.x,to.y)-iA.w,i=a/6.2831853*${VIEWS}.+${VIEWS}.,k=floor(i),f=i-k;
    // The whole part of iB.z is which tree this is, and the rest is how closed the wood is round it.
    float kind=floor(iB.z),crowd=iB.z-kind;vec4 cut=texelFetch(edge,ivec2(int(mod(k,${VIEWS}.)),int(normal.x+kind*normal.y+position.z)),0);vec2 e2=cut.rg*2.-1.,box=cut.ba*25.5;float x=mix(e2.x,e2.y,position.x),h=position.z/(normal.y-1.);
    vec3 p=vec3(to.y*x*box.x,mix(${BOX.y0.toFixed(2)},box.y,h),-to.x*x*box.x);vG=vec2(box.x*2.,box.y-(${BOX.y0.toFixed(2)}));vP=iA.xyz+p*iB.x+breeze(vec3(0.,p.y,0.),abs(x)*3.);
    vec2 c=vec2(clamp(x*.5+.5,.004,.996),(kind+uv.y)/${K}.);vUv=vec4((mod(k,${VIEWS}.)+c.x)/${VIEWS}.,(mod(k+1.,${VIEWS}.)+c.x)/${VIEWS}.,c.y,smoothstep(.32,.68,f));
    float q=cos(iA.w),s=sin(iA.w);vSun=vec3(sun.x*q-sun.z*s,sun.y,sun.x*s+sun.z*q);vec3 e=normalize(vec3(sun.x,0.,sun.z));vE=vec3(e.x*q-e.z*s,0.,e.x*s+e.z*q);
    vW=normalize(cameraPosition-vP);vec3 out_=normalize(vec3(p.x,1.2,p.z));
    // The maps end some 200 m from you. Past that a wood is dark low down and light on top, by how close its trees stand.
    float b=beyond(vP),up=p.y/9.6;vSv=mix(skyVis(vP),mix(1.-crowd*.85,1.,smoothstep(.25,1.,up)),b);vSv=pow(vSv,.72)*(b<1.?mix(openSide(vP,out_),1.,b):1.);vSl=mix(sunlight1(vP),mix(1.-crowd*1.05,1.,smoothstep(.55,1.,up)),b);vH=hazeAt(vP);vLm=lamps(vP,out_,.6);vT=iB.y;vSee=see;
    gl_Position=see<=0.?vec4(2.,2.,2.,1.):projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: /* glsl */`in vec3 vP;in vec4 vUv,vH;flat in vec3 vSun,vE;in vec3 vW,vLm;in float vSv,vSl;flat in float vT,vSee;flat in vec2 vG;uniform sampler2D A,B;
  void main(){
    // Most of the time one picture is enough. Two are mixed only while the angle passes from one to the next.
    vec4 a=vUv.w<=0.?texture(A,vUv.xz):vUv.w>=1.?texture(A,vUv.yz):mix(texture(A,vUv.xz),texture(A,vUv.yz),vUv.w);float raw=a.a,soft=max(fwidth(raw),.2);if(raw<.02)discard;
    // One dot of the picture is as wide as a hand. Finer than that the edge is broken up into leaves, and light and dark among them, as fine as you can see from where you are.
    vec2 g=vec2(fract(vUv.x*${VIEWS}.),fract(vUv.z*${K}.))*vG;vec4 N=texture(tNoise,g*vec2(.62,.33));float bits=(N.b*.6+N.g*.4-.5)*smoothstep(.20,.45,raw); // the leaves of all these trees hang, so the noise does. Where a picture is all but empty nothing is broken up, or crumbs would hang in the sky beside the tree
    float cut=mix(1.05,.42,vSee),al=clamp((raw+bits*1.1-cut)/soft+.5,0.,1.);if(al<.12)discard; // where the picture changes fast, in the mirror, even an empty dot can pass, and has no colour to give
    vec3 b=(vUv.w<=0.?texture(B,vUv.xz):vUv.w>=1.?texture(B,vUv.yz):mix(texture(B,vUv.xz),texture(B,vUv.yz),vUv.w)).rgb/raw,c=a.rgb/raw;c*=c*2.;c*=1.+bits*1.1*smoothstep(.1,.5,b.z);b.xy=b.xy*2.-1.;
    vec3 n=normalize(vec3(b.x,sqrt(max(0.,1.-dot(b.xy,b.xy)))*b.z,b.y));float thru=b.z*.75;
    c*=mix(vec3(.74+.52*vT),mix(vec3(.52,.62,.42),vec3(.86,.90,.56),vT),smoothstep(.1,.5,b.z));
    float sv=vSv,nl=max(dot(n,vSun),0.);vec3 sky=mix(horizon*.55,zenith*.9+horizon*.35,n.y*.5+.5)+glow*warm()*pow(max(dot(n,vE)*.6+.4,0.),2.);sky*=mix(vec3(1.10,1.02,.88),vec3(1.),sv*sv);
    vec3 col=c*((sky*sv+bounce*(1.-n.y*.6)*(.35+.65*sv))*1.05+vLm+sunCol*vSl*nl*.34+vec3(.88,1.14,.56)*mix(vec3(dot(sunCol,vec3(.3,.55,.15))),sunCol,.5)*vSl*thru*(.065+.26*pow(max(dot(-vW,sun),0.),5.)));
    col=mix(col,dot(col,vec3(.25,.6,.15))*vec3(1.05,1.,.92),.38*smoothstep(.4,.1,b.z));col=olive(col,.42*smoothstep(.1,.5,b.z));outColor=vec4(film(mix(col,vH.rgb,vH.a)),al);}`
})


const PAPER = 8, GUM = 3, ROUND = 2, CLEAR = 2, FIRST = [0, PAPER, PAPER + GUM, PAPER + GUM + ROUND], MANY = [PAPER, GUM, ROUND, CLEAR] // paperbarks, gums, domes down to the grass, and domes on a trunk
const NEAR = 150, MOST = 7000 // every tree in a tile that comes nearer than NEAR metres is weighed by itself. The rest go tile by tile, in fewer strokes.
const REACH = 9, HALF_TILE = T * Math.SQRT1_2 // a tree this near to the way always throws its shadow on it
const own = (x, z) => random(Math.imul(Math.round(x * 16), 73856093) ^ Math.imul(Math.round(z * 16), 19349663)) // a dice for each tree, so that it looks the same whatever stands or falls beside it

/** How near the way every tree stands, which way it lies, and how far along: from the lines themselves, because the maps are only there near you. */
function ways() {
  const C = 10, cells = new Map(), key = (i, j) => i * 4096 + j, put = (x, z, s) => { const k = key(Math.floor(x / C), Math.floor(z / C)), c = cells.get(k); c ? c.push(x, z, s) : cells.set(k, [x, z, s]) }
  for (let s = 0; s <= W.trail.length; s++) put(...W.trail.at(s), s); for (const w of W.sides) for (let i = 0; i <= w.length; i++) { const p = w.at(i); put(...p, W.lapNear(...p)) }
  const out = {d: 0, x: 0, z: 0, s: 0}
  return (x, z) => { let best = 1e9; const i = Math.floor(x / C), j = Math.floor(z / C); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const c = cells.get(key(a, b)); if (c) for (let k = 0; k < c.length; k += 3) { const d = (c[k] - x) ** 2 + (c[k + 1] - z) ** 2; if (d < best) { best = d; out.x = c[k]; out.z = c[k + 1]; out.s = c[k + 2] } } } out.d = Math.min(12.75, Math.sqrt(best)); if (out.d) { out.x = (out.x - x) / out.d; out.z = (out.z - z) / out.d } return out }
}
/** How many trees stand in a square round a place, from squares of 8 m that are added up once. */
function crowds(list) {
  const C = 8, w = COLS * T / C + 1, h = ROWS * T / C + 1, sum = new Int32Array(w * h), cell = (v, o, n) => clamp(Math.floor((v - o) / C) + 1, 0, n - 1)
  for (const t of list) sum[cell(t.z, Z0, h) * w + cell(t.x, X0, w)]++; for (let j = 0; j < h; j++) for (let i = 1; i < w; i++) sum[j * w + i] += sum[j * w + i - 1]; for (let j = 1; j < h; j++) for (let i = 0; i < w; i++) sum[j * w + i] += sum[(j - 1) * w + i]
  return (x0, z0, x1, z1) => { const a = cell(x0, X0, w) - 1, b = cell(z0, Z0, h) - 1, c = cell(x1, X0, w), d = cell(z1, Z0, h), at = (i, j) => i < 0 || j < 0 ? 0 : sum[j * w + i]; return at(c, d) - at(a, d) - at(c, b) + at(a, b) }
}
/** How much of a view one metre of wood takes away, in squares of 8 m: near the ground, where there is little but trunks, and up among the leaves. */
const SQUARE = 8, SW = COLS * T / SQUARE, SH = ROWS * T / SQUARE, WAYS = 96, STEPS = 40, STEEP = [.07, .115], SHUT = 4.6 // directions, squares outward, how steeply a look may climb, and what lets one part in a hundred through
const veil = (low, high, top, h) => h < 0 ? SHUT : h < 3.5 ? low * SQUARE : h < top ? high * SQUARE : 0 // for a look that passes h metres above the ground
function thickets(list) {
  const low = new Float32Array(SW * SH), high = new Float32Array(SW * SH), ground = new Float32Array(SW * SH), top = new Float32Array(SW * SH), many = new Uint8Array(SW * SH); for (let j = 0, k = 0; j < SH; j++) for (let i = 0; i < SW; i++, k++) ground[k] = W.lay(X0 + (i + .5) * SQUARE, Z0 + (j + .5) * SQUARE)
  for (const t of list) { const k = square(t.x, t.z), s = t.s / (SQUARE * SQUARE); low[k] += [.45, .3, 7, .5][t.kind] * s; high[k] += [2.4, 1.8, 7, 7.5][t.kind] * s; top[k] += (t.h * .8 - top[k]) / ++many[k] } return {low, high, ground, top}
}
const square = (x, z) => clamp((z - Z0) / SQUARE | 0, 0, SH - 1) * SW + clamp((x - X0) / SQUARE | 0, 0, SW - 1)
/**
 * All trees of the lake. `trees` holds them one by one: {x, z, y, h, kind, k, rot, s, tint, path, clip, ...}. While the world is being built other parts may still
 * change them: `clear` ground, `add` trees, or turn one (t.rot) and then call `changed()`. The first look at the forest puts them all into plain lists of numbers.
 */
export class Forest {
  constructor(renderer, tex, scene, shadow, mirror) {
    this.shadow = shadow; this.trees = []; this.extra = []; this.close = NEAR; shadow.casters.push(this)
    const look = [{map: tex.paperbark, tint: [1.30, 1.27, 1.17], sat: .12}, {map: tex.gumbark, tint: [6.35, 6.3, 5.85], sat: .08, pale: 1}, {map: tex.paperbark, tint: [.86, .82, .74], sat: .18}]; look.push(look[2])
    const bark = look.map(b => barkMaterial(b.map, tex.bark_n, b.tint, b.sat, .05, false, b.pale)), thin = look.map(b => barkMaterial(b.map, tex.bark_n, b.tint, b.sat, .05, true, b.pale)), leaves = leafMaterial(tex.atlas), dw = depthMaterial(), dl = depthMaterial(tex.atlas)
    const geos = this.geos = Array.from({length: PAPER + GUM + ROUND + CLEAR}, (_, k) => { const kind = k < PAPER ? 0 : k < PAPER + GUM ? 1 : k < PAPER + GUM + ROUND ? 2 : 3, sk = skeleton(kind, k + 1, k === PAPER + GUM - 1 ? {stems: 4, tilt: .26, r: .15} : {}), m = meshes(sk, tex.atlas.userData.cut, tex.atlas.userData.solid); return {kind, wood: sk.wood, near: geometry(m.near), far: geometry(m.far), leaf: geometry(m.leaf), thin: geometry(m.thin)} }); for (const g of geos) g.box = frame(g.leaf, g.far)
    this.kinds = geos.map(g => {
      const k = g.kind > 1, near = new Batch(g.near, bark[g.kind], 80, 1, k), sw = new Batch(g.far, dw, 320, 1, k), o = {near, full: new Batch(g.leaf, leaves, 80, 1, k), far: new Batch(g.far, thin[g.kind], 160, 1, k), some: new Batch(g.thin, leaves, 130, 1, k), few: new Batch(g.thin, leaves, 120, 1, k), sw, sl: new Batch(g.thin, dl, 320, .35, k, sw)}
      o.full.mesh.renderOrder = .5; o.some.mesh.renderOrder = .51; o.few.mesh.renderOrder = .52 // the leaves of every kind of tree near you are painted before any further off, so they can hide them
      scene.add(o.near.mesh, o.far.mesh, o.full.mesh, o.some.mesh, o.few.mesh); for (const b of [o.sw, o.sl]) { b.mesh.userData.roams = true; shadow.scene.add(b.mesh) } return o
    })
    // Every tree also has a picture, cut to its outline in bands, so light and haze can change with height. The lake mirrors nothing but pictures, near trees included.
    const card = (bands, first) => { const p = [], n = [], uv = [], idx = [], g = new THREE.InstancedBufferGeometry(); for (let j = 0; j <= bands; j++) for (const x of [0, 1]) { p.push(x, BOX.y0 + (BOX.y1 - BOX.y0) * j / bands, j); n.push(first, bands + 1, 0); uv.push(x, .003 + j / bands * .994) } for (let j = 0; j < bands; j++) idx.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g }
    const flat = flatMaterial(portraits(renderer, geos, tex, look), outlines(geos), geos.length); this.flat = new Batch(card(BANDS, 0), flat, MOST); this.mirror = mirror; this.scene = scene; this.card = card
    this.flat.mesh.layers.enable(mirror); this.flat.mesh.renderOrder = 1; scene.add(this.flat.mesh)
    this.materials = {bark, thin, leaves, dw, dl}; this.pale = barkMaterial(tex.sand, tex.sand_n, [.74, .72, .70], .8, .1)
  }
  get trees() { return this.all }
  set trees(list) { this.all = list; this.packed = false }
  /** Makes up its mind about every tree: which one it is, how it is turned, and whether it leans over the way. */
  plant(list) {
    this.way = ways(); this.trees = []; this.add(list)
  }
  /** Whole extra trees, such as those in gardens: [{x, z, y, h, kind}]. y is the height of the ground. `rot`, in radians, turns one by hand. */
  add(list) {
    for (const t of list) {
      const R = own(t.x, t.z), k = FIRST[t.kind] + Math.floor(R() * MANY[t.kind]), w = this.way(t.x, t.z), path = w.d; let rot = R() * 6.283, clip = null; const more = (R() - .5) * 1.1, tint = R() * (t.kind > 1 ? .5 : 1); if (path < 1.95) continue
      // Trees a few metres back lean over the trail and close above it. The nearest ones lean away, clear of runners.
      if (path < 7) rot = (path < 3.6 ? Math.atan2(w.z, -w.x) : Math.atan2(-w.z, w.x)) + more
      if (t.kind > 1 && path < 7.5) clip = [w.x, w.z, path]
      this.trees.push({x: t.x, z: t.z, y: t.y - .04, h: t.h, kind: t.kind, k, rot: t.rot ?? rot, s: t.h / 9.6, tint, path, along: path < 12 ? w.s : -1, clip, r: t.h * .6})
    }
    this.changed()
  }
  /** Takes away the trees whose trunks stand within r metres of a place, or those for which a function `gone(tree)` says so. */
  clear(x, z, r) { const gone = typeof x === 'function' ? x : t => (t.x - x) ** 2 + (t.z - z) ** 2 < r * r; this.trees = this.trees.filter(t => !gone(t)); this.changed() }
  /** Call this after you have changed a tree in `trees`. The list itself may simply be replaced. */
  changed() { this.packed = false }
  /** Puts all trees into plain lists of numbers, tile by tile. */
  pack() {
    const list = this.trees, n = list.length, from = this.from = new Int32Array(COLS * ROWS + 1), at = new Int32Array(n), many = crowds(list), f = k => new Float32Array(n * k); this.packed = true
    list.forEach((t, i) => { from[(at[i] = W.tileOf(t.x, t.z)) + 1]++ }); for (let i = 0; i < COLS * ROWS; i++) from[i + 1] += from[i]; const next = from.slice()
    // A: place and turn. B: size, tint and how closed the wood is, for limbs and leaves. P: the same for pictures. C: how it is clipped. U: across the light, up it and toward the sun.
    const A = this.A = f(4), B = this.B = f(3), P = this.P = f(3), C = this.C = f(3), L = this.L = f(3), H = this.H = f(1), V = this.V = new Uint8Array(n), D = this.casts = new Uint8Array(n), S = this.S = f(1), order = this.order = new Array(n)
    list.forEach((t, k) => {
      const i = next[at[k]]++, c = CROWD * smooth(4, 34, many(t.x - 20, t.z - 20, t.x + 20, t.z + 20)); order[i] = t; t.i = i; A[i * 4] = t.x; A[i * 4 + 1] = t.y; A[i * 4 + 2] = t.z; A[i * 4 + 3] = t.rot; B[i * 3] = P[i * 3] = t.s; B[i * 3 + 1] = P[i * 3 + 1] = t.tint; B[i * 3 + 2] = c; P[i * 3 + 2] = t.k + c * 2; if (t.clip) C.set(t.clip, i * 3)
      L[i * 3] = across(t.x, t.z); L[i * 3 + 1] = upLight(t.x, t.y, t.z); L[i * 3 + 2] = toward(t.x, t.z); H[i] = t.h; V[i] = t.k
      // Near the way every tree throws a shadow. In a wood farther off only some do, for the maps of sunlight already know that it is dark in there, and patches of light on the floor are what makes it a wood.
      D[i] = t.path < REACH || own(t.z, t.x)() < 5 / (1 + many(t.x, t.z - 12, t.x + 60, t.z + 12)) ? 1 : 0
      S[i] = t.kind === 2 ? Math.min(t.s * 1.9, Math.max(.3, t.path - 1.7)) : t.kind === 1 ? .1 + t.s * .26 : t.kind === 3 ? t.s * .42 : t.s * .36
    })
    const tiles = []; for (let t = 0; t < COLS * ROWS; t++) if (from[t + 1] > from[t]) { let y = 0, tall = 0, low = 1e9; for (let i = from[t]; i < from[t + 1]; i++) { low = Math.min(low, A[i * 4 + 1]); tall = Math.max(tall, A[i * 4 + 1] + H[i]) } y = (low + tall) / 2; const x = X0 + (t % COLS + .5) * T, z = Z0 + ((t / COLS | 0) + .5) * T; tiles.push({t, x, y, z, low, tall, r: Math.hypot(HALF_TILE + 6, tall - y), u: across(x, z), w: toward(x, z), from: from[t], to: from[t + 1], A: A.subarray(from[t] * 4, from[t + 1] * 4), P: P.subarray(from[t] * 3, from[t + 1] * 3)}) }
    this.thick = thickets(list); this.shut = [new Float32Array(WAYS), new Float32Array(WAYS)]; this.wet = new Uint8Array(WAYS); this.gaze = {x: 1e6, z: 1e6, y: 0}; this.tiles = tiles; const m = tiles.length; this.farTiles = new Int32Array(m); this.farKey = new Int32Array(m); this.shown = new Int32Array(m + 1).fill(-1); this.idx = new Int32Array(MOST); this.sorted = new Int32Array(MOST); this.dist = new Float32Array(MOST); this.count = new Int32Array(BINS + 1)
    if (!this.far || this.far.max < n) { if (this.far) this.far.mesh.removeFromParent(); const b = this.far = new Batch(this.card(FEW, this.geos.length * (BANDS + 1)), this.flat.mesh.material, n); b.mesh.layers.enable(this.mirror); b.mesh.renderOrder = 2; this.scene.add(b.mesh) }
  }
  /** What this view can see, nearest first, so that the far wood is mostly hidden before it is painted. */
  lists(cam) {
    if (!this.packed) this.pack()
    const f = this.frustum ??= new THREE.Frustum(), m = this.m ??= new THREE.Matrix4(); f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    // Left, right and behind only: the lake needs the tops of trees that the view does not.
    this.peer(cam.position)
    const F = f.planes, a = F[0].normal, b = F[1].normal, c = F[5].normal, ad = F[0].constant, bd = F[1].constant, cd = F[5].constant, {x, z} = cam.position, {tiles, A, H, dist, idx, sorted, count, farTiles, farKey} = this; let n = 0, m2 = 0; count.fill(0)
    for (let k = 0; k < tiles.length; k++) {
      const t = tiles[k], r = -t.r; if (a.x * t.x + a.y * t.y + a.z * t.z + ad < r || b.x * t.x + b.y * t.y + b.z * t.z + bd < r || c.x * t.x + c.y * t.y + c.z * t.z + cd < r) continue
      const d = Math.sqrt((t.x - x) * (t.x - x) + (t.z - z) * (t.z - z)); if (d - HALF_TILE > this.close) { if (!this.hidden(t, d)) { farTiles[m2] = k; farKey[m2++] = d / 24 | 0 } continue }
      for (let i = t.from; i < t.to; i++) {
        const h = H[i], X = A[i * 4], Y = A[i * 4 + 1] + h * .5, Z = A[i * 4 + 2], q = -h * .6 - 1; if (a.x * X + a.y * Y + a.z * Z + ad < q || b.x * X + b.y * Y + b.z * Z + bd < q || c.x * X + c.y * Y + c.z * Z + cd < q || n >= MOST) continue
        const e = Math.sqrt((X - x) * (X - x) + (Z - z) * (Z - z)); idx[n] = i; dist[n++] = e; count[Math.min(BINS - 1, e * 2 | 0) + 1]++
      }
    }
    for (let i = 0; i < BINS; i++) count[i + 1] += count[i]; for (let i = 0; i < n; i++) sorted[count[Math.min(BINS - 1, dist[i] * 2 | 0)]++] = i
    this.near(sorted, n); this.distant(m2)
  }
  near(sorted, n) {
    const {A, B, C, P, V, idx, dist, kinds, flat} = this; flat.reset(); for (let k = 0; k < kinds.length; k++) { const o = kinds[k]; o.near.reset(); o.full.reset(); o.far.reset(); o.some.reset(); o.few.reset(); o.most = o.more = o.less = 0 }
    for (let j = 0; j < n; j++) {
      const i = idx[sorted[j]], d = dist[sorted[j]], a = i * 4, b = i * 3
      if (d < FLAT[3] + 1) {
        const o = kinds[V[i]], crowd = B[b + 2], wood = d < SIMPLE + 1.2 ? o.near : o.far; let q = null; wood.push(A[a], A[a + 1], A[a + 2], A[a + 3], B[b], B[b + 1], crowd, C[b], C[b + 1], C[b + 2])
        if (d < CUT + 1.2) { q = o.full; o.most = Math.max(o.most, share(d - 2, crowd)) } else if (d < SPARSE + 1.2) { q = o.some; o.more = Math.max(o.more, share(d - 2, crowd)) } else { q = o.few; o.less = Math.max(o.less, share(d - 2, crowd)) }
        q.push(A[a], A[a + 1], A[a + 2], A[a + 3], B[b], B[b + 1], crowd, C[b], C[b + 1], C[b + 2])
      }
      flat.push(A[a], A[a + 1], A[a + 2], A[a + 3], P[b], P[b + 1], P[b + 2])
    }
    for (let k = 0; k < kinds.length; k++) { const o = kinds[k]; o.full.share(o.most); o.some.share(o.more); o.few.share(o.less); o.near.flush(); o.full.flush(); o.far.flush(); o.some.flush(); o.few.flush() } flat.flush()
  }
  /** The tiles far away, whole, nearest first. The list goes to the graphics chip again only when it has changed. */
  distant(m) {
    const {farTiles: q, farKey: key, shown, tiles, far} = this
    for (let i = 1; i < m; i++) { const t = q[i], d = key[i]; let j = i - 1; for (; j >= 0 && (key[j] > d || key[j] === d && q[j] > t); j--) { q[j + 1] = q[j]; key[j + 1] = key[j] } q[j + 1] = t; key[j + 1] = d }
    let same = shown[m] === -1; for (let i = 0; i < m && same; i++) same = shown[i] === q[i]; if (same) return; for (let i = 0; i < m; i++) shown[i] = q[i]; shown[m] = -1
    let n = 0; for (let i = 0; i < m; i++) { const t = tiles[q[i]]; far.a.array.set(t.A, n * 4); far.b.array.set(t.P, n * 3); n += t.to - t.from } far.n = n; far.flush()
  }
  /** Looks out in all directions, now and then as you move: how far off the wood shuts, and where water shows through it. */
  peer({x, y, z}) {
    const g = this.gaze; if (Math.hypot(x - g.x, z - g.z) < 4 && Math.abs(y - g.y) < 1) return; g.x = x; g.z = z; g.y = y; const {low, high, ground, top} = this.thick
    for (let w = 0; w < WAYS; w++) {
      const a = w / WAYS * Math.PI * 2, dx = Math.sin(a) * SQUARE, dz = -Math.cos(a) * SQUARE; let p = 0, q = 0, r = 0, s = 0, end = 1e9, over = 1e9
      for (let i = 1; i <= STEPS; i++) {
        const k = square(x + dx * i, z + dz * i), up = y - ground[k], d = i * SQUARE, l = low[k], h = high[k], m = top[k]
        p += veil(l, h, m, up); q += veil(l, h, m, up + .03 * d); r += veil(l, h, m, up + STEEP[0] * d); s += veil(l, h, m, up + STEEP[1] * d); if (p > SHUT && q > SHUT && r > SHUT) { end = Math.min(end, d); if (s > SHUT) { over = d; break } }
      }
      this.shut[0][w] = end; this.shut[1][w] = over
      // Water counts as far as it can mirror anything worth seeing. Reeds hide it, unless you stand above them.
      let t = 0; this.wet[w] = 0; for (let d = 2; d < 92 && t < 3; d += 5) { const px = x + Math.sin(a) * d, pz = z - Math.cos(a) * d; if (W.wet(px, pz) < 0 && W.reeds(px, pz) < .5) { this.wet[w] = 1; break } t += low[square(px, pz)] * 5 + (y < 3.2 && W.reeds(px, pz) > .5 ? 1.5 : 0) }
    }
  }
  /** Whether a tile at some distance lies wholly behind closed wood. */
  hidden(t, d) {
    const g = this.gaze, a = Math.atan2(t.x - g.x, g.z - t.z) / (Math.PI * 2) * WAYS, half = Math.asin(Math.min(1, (HALF_TILE + 6) / d)) / (Math.PI * 2) * WAYS, reach = d - HALF_TILE - 8, climb = (t.tall - g.y) / reach, shut = this.shut[climb < STEEP[0] ? 0 : 1]; if (climb > STEEP[1]) return false
    for (let i = Math.floor(a - half); i <= Math.ceil(a + half); i++) if (shut[(i % WAYS + WAYS) % WAYS] > reach) return false; return true
  }
  /** Whether water shows anywhere between two headings, or null where nobody has looked yet. */
  water(x, z, from, to) {
    const g = this.gaze; if (!g || Math.hypot(x - g.x, z - g.z) > 9) return null; const k = Math.PI * 2 / WAYS; for (let i = Math.floor(from / k); i <= Math.ceil(to / k); i++) if (this.wet[(i % WAYS + WAYS) % WAYS]) return true; return false
  }
  /** Every limb near the trail between two places on it, in metres round the lap, as lists of [x, y, z, radius]. Other parts add those of their own trees to `extra`. */
  limbs(s0, s1) {
    if (!this.packed) this.pack(); const out = [], here = s => s >= s0 && s <= s1
    for (const t of this.order) if (t.path < 9 && here(t.along)) {
      const c = Math.cos(t.rot), z = Math.sin(t.rot), k = t.s
      for (const w of this.geos[t.k].wood) out.push(w.pts.map(({p, r}) => { let x = (p[0] * c + p[2] * z) * k, y = p[1] * k, q = (-p[0] * z + p[2] * c) * k; if (t.clip) { const [a, b, d] = t.clip, over = Math.min(2.3, d - .35) - d + x * a + q * b; if (over > 0) { const f = over * .93 * smooth(3.7, 2.7, y); x -= a * f; q -= b * f } } return [x + t.x, y + t.y, q + t.z, r * k] }))
    }
    for (const l of this.extra) if (s0 < -1e8 || here(W.lapNear(l[0][0], l[0][2]))) out.push(l); return out
  }
  /** Whether a trunk is in the way of somebody with this radius: null, or the step [x, z] that takes them out of the one they are deepest in. */
  solid(x, z, r = .3) {
    if (!this.packed) this.pack(); let deep = 0, u = 0, v = 0; const {A, S, from} = this, w = r + (this.stout ??= S.reduce((a, b) => Math.max(a, b), 0)), i0 = clamp(Math.floor((x - w - X0) / T), 0, COLS - 1), i1 = clamp(Math.floor((x + w - X0) / T), 0, COLS - 1), j0 = clamp(Math.floor((z - w - Z0) / T), 0, ROWS - 1), j1 = clamp(Math.floor((z + w - Z0) / T), 0, ROWS - 1) // the stoutest clump there is may stand on the tile next door
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = from[j * COLS + i]; k < from[j * COLS + i + 1]; k++) { const dx = x - A[k * 4], dz = z - A[k * 4 + 2], q = S[k] + r, d = dx * dx + dz * dz; if (d >= q * q) continue; const l = Math.sqrt(d), o = q - l; if (o > deep) { deep = o; u = l > 1e-6 ? dx / l * o : o; v = l > 1e-6 ? dz / l * o : 0 } }
    return deep ? [u, v] : null
  }
  /** The trees that can throw a shadow into one column of the shadow sheet: between l and h metres across the light, lo and hi up it, and no farther from the sun than `back`. */
  cast(l, h, lo, hi, back) {
    if (!this.packed) this.pack(); const {tiles, A, B, C, L, H, V, casts, kinds} = this, half = HALF_TILE + 9, cos = .9936; for (let k = 0; k < kinds.length; k++) kinds[k].sw.reset()
    for (let q = 0; q < tiles.length; q++) {
      const t = tiles[q]; if (t.u + half < l || t.u - half > h || t.w + half < back) continue; if (upLight(t.x, t.tall, t.z) + 6 < lo || upLight(t.x, t.low, t.z) - 6 > hi) continue
      for (let i = t.from; i < t.to; i++) { const a = i * 4, b = i * 3, r = H[i] * .5; if (!casts[i] || L[b] + r < l || L[b] - r > h || L[b + 1] > hi + .5 || L[b + 1] + H[i] * cos + .8 < lo || L[b + 2] + r < back) continue; kinds[V[i]].sw.push(A[a], A[a + 1], A[a + 2], A[a + 3], B[b], B[b + 1], 0, C[b], C[b + 1], C[b + 2]) }
    }
    for (let k = 0; k < kinds.length; k++) { kinds[k].sw.flush(); kinds[k].sl.flush() }
  }
  update(camera, dt) {
    const p = camera.position, l = this.last ??= p.clone(), vx = dt > 0 && dt < 1 ? (p.x - l.x) / dt : 0, vz = dt > 0 && dt < 1 ? (p.z - l.z) / dt : 0; this.shadow.follow(p.x, p.z, vx, vz); l.copy(p)
  }
}
const BINS = 512
/** The part itself: see src/parts.js. */
export async function forest({renderer, tex, scene, shadow, mirror, step}) { const t = performance.now(), f = new Forest(renderer, tex, scene, shadow, mirror); await step(); f.plant(W.trees()); f.made = performance.now() - t; return f }
