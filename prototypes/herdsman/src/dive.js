// The lake from below. It is a scene of its own, painted instead of the other one while your eyes are under water, so it costs nothing on the lap. It is not even
// made before somebody goes exploring. Where everybody down there is going is in src/swim.js, and what they look like in src/beasts.js.
import * as THREE from 'three'
import {FINISH, OUT, U, material as plain, sunAt} from './light.js'
import {BEASTS} from './beasts.js'
import {FLOOR, Walls, inside, near as within, outside, rim, settle, site} from './deep.js'
import {artAt, drawings, grain, raise, road, stone} from './city.js'
import {Life, bed} from './swim.js'
import {random, reeds, smooth} from './world.js'
import {EGGS, Nest} from './eggs.js'

const {sin, cos, PI, floor, max, min, hypot} = Math
const material = o => plain({...o, uniforms: {...o.uniforms, ...lid}})
const CELL = .8, SIDE = 64 // the squares the bottom is made of: how wide, and how many each way
/** What lies in the way of the light: a small picture taken from straight up the beams, of how much there is in the way (r) and how deep it is (g, in metres), with smaller copies for soft edges. The city has a larger one that stands still: only how deep. */
const LID = {n: 512, wide: 20, target: null}, CITY = {n: 1024, wide: 84, target: null, stamp: ''}, lid = {tLid: {value: null}, lidAt: {value: new THREE.Vector4(0, 0, 1 / LID.wide, 0)}, tCity: {value: null}, cityAt: {value: new THREE.Vector4(0, 0, 1 / CITY.wide, 0)}, siteAt: {value: new THREE.Vector4()}}
/** The light down there. The water of these lakes is the colour of weak tea, from the leaves, so blue goes first and green comes farthest. In the great
 *  hole it is clear, for whatever reason such holes are: `lidAt.w` says how much of that there is about you. */
const WATER = /* glsl */`uniform sampler2D tLid;uniform vec4 lidAt;
uniform sampler2D tCity;uniform vec4 cityAt,siteAt;
vec3 loss_(){return mix(vec3(.158,.108,.186),vec3(.066,.030,.037),lidAt.w);}
#define LOSS loss_()
// The sun as it gets through the surface. The eye gets used to it, or everything down there would be white soon after sunrise.
vec3 sunIn(){return sunCol/(1.+.9*dot(sunCol,vec3(.3,.55,.15)));}
vec3 daylight(){return zenith*1.15+horizon*.9+glow*.12+sunIn()*(.03+.6*max(sun.y,0.));}
// Whatever way the sun stands, under water its light comes down steeply.
vec3 beam(){vec3 s=normalize(vec3(sun.x,max(sun.y,.18),sun.z));s.xz*=.752;return vec3(s.x,sqrt(1.-dot(s.xz,s.xz)),s.z);}
float sunny(){return ss(-.02,.09,sun.y);}
// The bright net that small waves throw on everything below them.
float net(vec2 p){float t=time;p+=(vec2(texture(tNoise,p*.05+t*.009).r,texture(tNoise,p*.05-t*.008+.4).g)-.5)*.9;
  float a=texture(tNoise,p*.150+vec2(t*.021,t*.012)).r,b=texture(tNoise,p*.171-vec2(t*.015,-t*.019)+.37).g,c=max(1.-abs(a-b)*3.1,0.),d=texture(tNoise,p*.118-vec2(-t*.011,t*.016)+.71).r,e=texture(tNoise,p*.139+vec2(t*.013,-t*.017)+.13).g,f=max(1.-abs(d-e)*3.1,0.);c*=c;f*=f;return .80*(c*c*c+f*f*f)*(.35+.65*max(c,f))+.10*c*f;}
vec3 murk(vec3 d,float y){
  vec3 c=mix(vec3(.0110,.0150,.0070),vec3(.074,.102,.044),ss(-.95,.12,d.y));c=mix(c,vec3(.300,.360,.165),ss(.02,1.,d.y));
  if(lidAt.w>0.){vec3 e=mix(vec3(.0035,.0150,.0175),vec3(.020,.078,.080),ss(-1.,.10,d.y));e=mix(e,vec3(.135,.380,.330),ss(-.05,1.,d.y));c=mix(c,e,lidAt.w);}
  float m=max(dot(d,beam()),0.);return (c*daylight()+vec3(.230,.225,.075)*sunIn()*sunny()*(.16*m*m+.42*pow(m,6.)))*exp(LOSS*min(y,0.)*.42);
}
// Seen from below, the shafts of light all run together at the sun, as rails do far off.
vec3 rays(vec3 d,float y){
  vec3 b=beam(),u=normalize(vec3(b.y,-b.x,0.)),w=cross(b,u);float z=dot(d,b);vec2 q=vec2(dot(d,u),dot(d,w));float r=length(q),a=atan(q.y,q.x)/6.2831853;
  float k=texture(tNoise,vec2(a*2.,.31+time*.008)).r*.6+texture(tNoise,vec2(a*3.,.77-time*.011)).b*.4;k=ss(.46,.80,k);
  return vec3(.55,.66,.25)*sunIn()*sunny()*k*ss(-.45,.70,z)*ss(.02,.35,r)*.34*exp(LOSS*min(y,0.)*.42);
}
vec3 through(vec3 c,vec3 p){vec3 d=p-cameraPosition;float l=length(d);d/=max(l,.001);vec3 far=exp(-LOSS*l);return mix(murk(d,mix((p.y+cameraPosition.y)*.5,cameraPosition.y*.6,ss(5.,17.,l)))+rays(d,cameraPosition.y),c,far);}
// How much of the light is kept off here by what swims, lies or grows above. The higher that is, the wider and fainter the edge, for the water spreads the light.
float shaded(vec3 p,vec3 b){
  vec2 q=(p.xz-b.xz/b.y*p.y-lidAt.xy)*lidAt.z,e=abs(q);float rim=ss(.5,.42,max(e.x,e.y));if(rim<=0.)return 0.;q+=.5;
  vec4 m=textureLod(tLid,q,3.6);if(m.r<.004)return 0.;float up=-p.y-m.g/m.r;if(up<.03)return 0.;
  float w=clamp(.020+up*.115,.02,.42),l=max(log2(w*lidAt.z*512.)-.6,0.);vec2 o=vec2(w,w*.42)*lidAt.z*.62;
  float s=textureLod(tLid,q+o,l).r+textureLod(tLid,q+vec2(-o.y,o.x),l).r+textureLod(tLid,q-o,l).r+textureLod(tLid,q+vec2(o.y,-o.x),l).r;return min(s*.25,1.)*ss(.03,.12,up)*rim*exp(-up*.10);
}
// The city keeps the light off as well: of the sun (x), and of the sky (y), which is what makes it dim under a roof and in a corner.
float above_(vec2 q,float y){return ss(.10,.42,y-texture(tCity,q).r);}
vec2 roofed(vec3 p,vec3 b){
  if(cityAt.w<.5||p.y>-5.)return vec2(0.);vec2 q=(p.xz-b.xz/b.y*p.y-cityAt.xy)*cityAt.z+.5,e=abs(q-.5);if(max(e.x,e.y)>.485)return vec2(0.);
  float y=-p.y,t=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(floor(time*60.),64.),vec2(.06711056,.00583715))))*1.5708,c=cos(t),s=sin(t),up=0.,n=0.,sky=0.;mat2 m=mat2(c,s,-s,c);
  for(int i=0;i<4;i++){vec2 o=m*(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.));float d=y-texture(tCity,q+o*1.0*cityAt.z).r,k=ss(.10,.42,d);up+=k*d;n+=k;sky+=k+above_(q+m*o*2.7*cityAt.z,y);}
  float w=(.045+.050*min(n>0.?up/n:0.,9.))*cityAt.z,sun_=0.;for(int i=0;i<6;i++){float a=float(i)*2.399963+t*4.,r=sqrt((float(i)+.5)/6.)*2.;sun_+=above_(q+vec2(cos(a),sin(a))*r*w,y);}
  return vec2(sun_/6.,sky*.125);
}
vec3 lightUnder(vec3 a,vec3 n,vec3 p,float gloss){
  vec3 b=beam(),v=normalize(cameraPosition-p),day=daylight();float l=distance(cameraPosition,p);vec2 roof=roofed(p,b);float dark=max(shaded(p,b),roof.x),w=mix(net(p.xz-b.xz/b.y*p.y),.17,max(mix(ss(6.,14.,l),ss(16.,40.,l),lidAt.w),.72*ss(4.,20.,-p.y))),s=max(dot(n,b),0.);
  vec3 sunlit=(sunIn()*vec3(.80,.95,.88)*sunny()*1.25+day*.40)*(.26+2.75*w)*(1.-.90*dark);
  vec3 c=a*(day*mix(vec3(.080,.098,.052),vec3(.60,.68,.42),ss(-1.,1.,n.y))*(1.-.42*dark)*(1.-.70*roof.y)+sunlit*(s+.08*(n.y+1.)));
  c+=sunlit*gloss*pow(max(dot(n,normalize(b+v)),0.),36.)*.5;float f=pow(1.-max(dot(n,v),0.),4.);c+=murk(reflect(-v,n),p.y)*f*gloss*.7;
  return c*1.45*exp(LOSS*min(p.y,0.)*.50);
}`
const BELOW = 'col=through(col,vP);' + FINISH

/** Remembers `f` for the squares of a grid round you, so that going on asks for one new row at a time. All of it is forgotten when the hole in the lake has moved. */
function remember(f, N = 128) { const known = new Float32Array(N * N), who = new Int32Array(N * N).fill(1 << 30); let n = site.n; return (i, j) => { if (n !== site.n) { n = site.n; who.fill(1 << 30) } const k = (j & N - 1) * N + (i & N - 1), id = i * 8192 + j; if (who[k] !== id) { who[k] = id; known[k] = f(i, j) } return known[k] } }
const mudMaterial = (tex, rough) => material({
    side: THREE.DoubleSide, uniforms: {floor_: {value: tex.floor}, litter_n: {value: tex.litter_n}, grain: {value: rough}}, vertex: 'out vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
    fragment: /* glsl */`in vec3 vP,vN;uniform sampler2D floor_,litter_n,grain;${WATER}
    void main(){float in_=siteAt.z*ss(53.,48.,distance(vP.xz,siteAt.xy)),deep=in_*ss(-6.,-10.,vP.y);vec2 p=vP.xz;float a=texture(tNoise,p*.021).a,b=texture(tNoise,p*.063+.3).a,c=texture(tNoise,p*.31).r,l=distance(cameraPosition,vP),fine=ss(9.,2.,l);
      // The same litter lies there twice, turned and of another size, so that nobody sees it repeat.
      vec2 q=mat2(.80,-.60,.60,.80)*p*.47+.37;float turned=ss(.44,.56,texture(tNoise,p*.11+.6).a);vec3 leaf=mix(texture(floor_,p*.31).rgb,texture(floor_,q).rgb,turned);leaf*=leaf;leaf=mix(vec3(dot(leaf,vec3(.35,.5,.15))),leaf,.45)*vec3(1.10,.74,.42);
      // Fine silt, in ripples where it is bare, with a skin of green on it here and there.
      float wave=sin(dot(p,vec2(5.1,3.3))+3.4*texture(tNoise,p*.09).r+2.*c),dip=(wave*.5+.5)*(1.-ss(.36,.52,a));
      vec3 silt=mix(vec3(.100,.080,.046),vec3(.200,.166,.100),b)*(.72+.42*c+.16*dip),weed=mix(vec3(.022,.036,.008),vec3(.080,.108,.022),c);
      float leaves=ss(.42,.55,a+(c-.5)*.20)*(1.-.88*deep),moss=ss(.51,.62,b+(c-.5)*.26+.10*ss(-3.2,-1.,vP.y))*.85*(1.-.55*deep);silt=mix(silt,mix(vec3(.175,.150,.098),vec3(.290,.255,.180),b)*(.80+.34*c+.14*dip),deep);
      vec3 n=mix(texture(litter_n,p*.31).xyz,texture(litter_n,q).xyz,turned)*2.-1.,col=mix(mix(silt,leaf*1.25,leaves*.90),weed,moss);
      n=normalize(normalize(vN)+vec3(n.x,0.,n.y)*mix(.30,1.0,leaves)*fine+vec3(.84,0.,.54)*cos(dot(p,vec2(5.1,3.3))+3.4*texture(tNoise,p*.09).r+2.*c)*.16*(1.-leaves)*(1.-moss)*fine);
      // The wall of the hole is the limestone that all of Perth stands on, in beds, with silt on every ledge.
      vec3 N=normalize(vN);float cliff=in_*ss(.90,.70,N.y+(c-.5)*.10);if(cliff>0.){float k=ss(.38,.62,abs(N.x)/(abs(N.x)+abs(N.z)+1e-4));vec3 U=normalize(vec3(1.-k,0.,k));vec2 w=vP.xy,W=vP.zy+3.7;vec4 k0=mix(texture(grain,w*vec2(.036,.060)+.2),texture(grain,W*vec2(.036,.060)+.2),k),k1=mix(texture(grain,w.yx*vec2(.21,.17)),texture(grain,W.yx*vec2(.21,.17)),k),k2=mix(texture(grain,w*.74),texture(grain,W*.74),k);
        float bed_=.5+.5*sin(vP.y*3.1+(k0.b-.5)*7.+k1.b*1.6),light=clamp(.46+(k0.b-.5)*1.1+(k1.b-.5)*.9+(k2.b-.5)*.5*ss(26.,5.,l)+(bed_-.5)*.20,0.,1.);
        vec3 rock=mix(vec3(.120,.098,.064),vec3(.350,.305,.215),light);rock=mix(rock,mix(vec3(.036,.052,.014),vec3(.130,.155,.048),k1.b),ss(.44,.74,a*.55+k0.b*.35+.12*ss(-15.,-5.,vP.y))*.62);rock=mix(rock,silt,ss(.62,.86,N.y)*ss(.40,.62,k1.b)*.8);
        vec2 d=(k0.xy-.5)*vec2(1.7,2.2)+(k1.yx-.5)*1.5+(k2.xy-.5)*1.0*ss(26.,6.,l);d.y+=(bed_-.5)*.35;col=mix(col,rock,cliff);n=normalize(mix(n,normalize(N+(U*d.x+vec3(0.,1.,0.)*d.y)*ss(70.,14.,l)),cliff));}
      col=lightUnder(col,n,vP,.04);${BELOW}}`
  })
/** The bottom, in squares round you. */
function bottom(mat) {
  const n = SIDE + 1, g = new THREE.PlaneGeometry(1, 1, SIDE, SIDE), at = g.attributes.position, high = remember((i, j) => bed(i * CELL, j * CELL)); let I = 1e9, J = 1e9; at.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage)
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false
  mesh.userData.follow = (x, z, all) => {
    const i0 = Math.round(x / CELL) - SIDE / 2, j0 = Math.round(z / CELL) - SIDE / 2; if (i0 === I && j0 === J && !all) return; I = i0; J = j0; const P = at.array, V = g.attributes.normal.array; let k = 0
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) { const a = i0 + i, b = j0 + j; P[k] = a * CELL; P[k + 1] = high(a, b) - (site.on ? 1.6 * smooth(57, 54, hypot(a * CELL - site.x, b * CELL - site.z)) : 0); P[k + 2] = b * CELL; const u = high(a - 1, b) - high(a + 1, b), w = high(a, b - 1) - high(a, b + 1), l = hypot(u, 2 * CELL, w); V[k] = u / l; V[k + 1] = 2 * CELL / l; V[k + 2] = w / l }
    at.needsUpdate = g.attributes.normal.needsUpdate = true
  }
  return mesh
}
/** The hole and what lies round it, in rings. It is laid once for each place, and from its edge outward it runs under the squares. */
function basin(mat) {
  const R = []; for (let r = 0; r < 25; r += 1.3) R.push(r); for (let r = 25; r < 50; r += .56) R.push(r); for (let r = 50; r < 61; r += 1.6) R.push(r); for (let r = 62; r < 150; r *= 1.11) R.push(r); const A = 184, n = R.length * (A + 1), g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(n * 3), 3), N = new THREE.BufferAttribute(new Float32Array(n * 3), 3), I = []
  for (let k = 0; k < R.length - 1; k++) for (let j = 0; j < A; j++) { const a = k * (A + 1) + j, b = a + A + 1; I.push(a, b, b + 1, a, b + 1, a + 1) } g.setAttribute('position', P); g.setAttribute('normal', N); g.setIndex(I); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false
  mesh.userData.lay = () => { mesh.visible = site.on; if (!site.on) return; let o = 0; for (const r of R) for (let j = 0; j <= A; j++, o += 3) { const a = j % A / A * 2 * PI, x = site.x + sin(a) * r, z = site.z + cos(a) * r, e = .35, u = bed(x - e, z) - bed(x + e, z), w = bed(x, z - e) - bed(x, z + e), l = hypot(u, 2 * e, w); P.array.set([x, bed(x, z) - .30 * smooth(58, 63, r), z], o); N.array.set([u / l, 2 * e / l, w / l], o) } P.needsUpdate = N.needsUpdate = true }
  return mesh
}
/** The surface from below. Straight up you look out, through a round window: beyond some forty-nine degrees all of it is a mirror. */
function ceiling() {
  const g = new THREE.PlaneGeometry(300, 300, 40, 40), P = g.attributes.position; g.rotateX(PI / 2); for (let i = 0; i < P.count; i++) P.setXYZ(i, ...[P.getX(i), 0, P.getZ(i)].map((v, k) => k === 1 ? 0 : v * (.16 + .84 * (v / 150) ** 2) + .43 + k * .1)) // small squares overhead, large ones far off, and no corner right above the eye
  const m = new THREE.Mesh(g, material({
    side: THREE.DoubleSide, vertex: 'out vec3 vP;void main(){vP=vec3(position.x+cameraPosition.x,0.,position.z+cameraPosition.z);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
    fragment: /* glsl */`in vec3 vP;${WATER}
    vec2 wave(vec2 p,float t){float e=.0136;vec2 q=p*.125+vec2(t,t*.6)*.125;float a=texture(tNoise,q).a;return vec2(a-texture(tNoise,q+vec2(e,0.)).a,a-texture(tNoise,q+vec2(0.,e)).a)*9.;}
    void main(){vec3 v=normalize(vP-cameraPosition);float l=distance(vP,cameraPosition);vec2 p=vP.xz,r=(wave(p*.9,time*.16)*.55+wave(p*vec2(3.1,2.6),-time*.26)*.45)*.36*mix(1.,.55,ss(4.,16.,l));if(l<9.)r+=wave(mat2(.8,.6,-.6,.8)*p*8.3,time*.55)*.10*ss(9.,3.,l);
      vec3 n=normalize(vec3(r.x,-1.,r.y)),out_=refract(v,n,1.333),back=reflect(v,n);back.y=-abs(back.y);float f=1.;vec3 sky=vec3(0.);
      if(dot(out_,out_)>.1){out_.y=max(out_.y,.01);f=.02+.98*pow(1.-clamp(dot(out_,-n),0.,1.),5.);float bank=.10+.20*texture(tNoise,vec2(atan(out_.x,out_.z)*.35,.2)).a;float to=max(dot(out_,sun),0.);
        sky=mix(vec3(.030,.040,.018)*daylight(),skyBase(out_)*vec3(1.02,1.,.86),ss(bank-.05,bank+.05,out_.y))+sunIn()*(pow(to,420.)*9.+pow(to,40.)*.55)*sunny();}
      // The mirror shows the lake bed and the light in the water, and the crests of the ripples gather light, as they do on the bottom.
      vec3 under_=murk(back,-1.2)*1.15+vec3(.016,.020,.006)*daylight();under_+=(daylight()*vec3(.075,.115,.060)+vec3(.80,.95,.38)*sunIn()*sunny()*.34)*net(p*1.35+r*2.)*ss(20.,3.,l);
      vec3 col=mix(sky,under_,clamp(f,0.,1.));${BELOW}}`
  })); m.frustumCulled = false; return m
}
/** What there is where there is nothing: the colour of the water. */
function deepness() { const m = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 20), material({side: THREE.BackSide, depthWrite: false, vertex: 'out vec3 vP;void main(){vP=position+cameraPosition;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}', fragment: `in vec3 vP;${WATER}void main(){vec3 d=normalize(vP-cameraPosition),col=murk(d,cameraPosition.y*.6)+rays(d,cameraPosition.y);${FINISH}}`})); m.frustumCulled = false; m.renderOrder = -1; return m }

/** Many of one thing in one draw: the shape, and what each of them brings along. */
function many(shape, mat, n, sizes, vertex = null) {
  const g = new THREE.InstancedBufferGeometry(); for (const k in shape.attributes) if (k !== 'uv' || shape.keep) g.setAttribute(k, shape.attributes[k]); g.setIndex(shape.index); g.instanceCount = 0; const out = {n}
  for (const [k, size] of Object.entries(sizes)) { const a = out[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) } out.mesh = new THREE.Mesh(g, mat); out.mesh.frustumCulled = false
  // Seen from straight up the beams, for the shadows.
  if (vertex) { const m = out.shade = new THREE.Mesh(g, plain({side: THREE.DoubleSide, uniforms: lid, vertex: 'uniform vec4 lidAt;uniform vec3 sun;vec3 beam(){vec3 s=normalize(vec3(sun.x,max(sun.y,.18),sun.z));s.xz*=.752;return vec3(s.x,sqrt(1.-dot(s.xz,s.xz)),s.z);}' + vertex.replace(/gl_Position=projectionMatrix[^;]*;/, 'vec3 b=beam();gl_Position=vec4((vP.xz-b.xz/b.y*vP.y-lidAt.xy)*lidAt.z*2.,-vP.y/12.-1.,1.);'), fragment: 'in vec3 vP;void main(){if(vP.y>.02)discard;outColor=vec4(1.,-vP.y,0.,1.);}'})); m.frustumCulled = false }
  return out
}
const card = () => { const q = new THREE.PlaneGeometry(1, 1); q.keep = true; return q }
/** A body that swims: a wave runs down it from the head, and grows toward the tail. */
const swims = B => { const [amp, head, pow, k] = B.bend, [jy, jz] = B.jaw ?? [0, 0], f = v => v.toFixed(4); return /* glsl */`in vec3 tone;in float bone${B.jaw ? ',jaw' : ''};in vec4 iA,iB;in vec2 iC;out vec3 vP,vN,vC,vQ,vN0;out float vS;flat out float vK;
  vec2 turn(vec2 q,float a){float c=cos(a),s=sin(a);return vec2(q.x*c-q.y*s,q.x*s+q.y*c);}
  void main(){vec3 p=position,n=normal;vQ=p;vN0=n;vC=tone;vS=iC.y;vK=bone;
    ${B.jaw ? `float open=(${f(B.jaw[2])}-iC.x)*jaw;p.zy=turn(p.zy-vec2(${f(jz)},${f(jy)}),open)+vec2(${f(jz)},${f(jy)});n.zy=turn(n.zy,open);` : ''}
    if(bone>3.5){float w=sin(iB.w*1.4+(bone>4.5?0.:3.1416)),d=abs(p.x)-.07;p.y+=w*d*.55;p.z+=cos(iB.w*1.4+(bone>4.5?0.:3.1416))*d*.45;}
    float s=clamp((${f(B.nose)}-p.z)/${f(B.long)},0.,1.2),w=${f(amp * B.long)}*(${f(head)}+${f(1 - head)}*pow(s,${f(pow)})),q=iB.w-${f(k)}*s;p.x+=w*sin(q);n.z-=w*${f(k / B.long)}*cos(q)*n.x;
    p.xy=turn(p.xy,-iB.z);n.xy=turn(n.xy,-iB.z);p.zy=turn(p.zy,iB.y);n.zy=turn(n.zy,iB.y);
    float c=cos(iB.x),S=sin(iB.x);p*=iA.w;vP=vec3(p.x*c+p.z*S,p.y,-p.x*S+p.z*c)+iA.xyz;vN=vec3(n.x*c+n.z*S,n.y,-n.x*S+n.z*c);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}` }
const skin = (B, light) => `in vec3 vP,vN,vC,vQ,vN0;in float vS;flat in float vK;${WATER}
  // The skin of a crocodile: how deep in a crack between two scales this is, and a number for the scale.
  vec3 cells(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.,k=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),r=fract(sin(vec2(dot(i+g,vec2(127.1,311.7)),dot(i+g,vec2(269.5,183.3))))*43758.5453),d=g+.5+(r-.5)*.46-f;float l=length(d);if(l<a){b=a;a=l;k=r.x;}else b=min(b,l);}return vec3(b-a,k,a);}
  vec3 raised(vec3 n,float h){vec3 x=dFdx(vP),y=dFdy(vP),r=cross(y,n),s=cross(n,x);float d=dot(x,r);return normalize(abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*s));}
  void main(){vec3 q=vQ,a=vC;float gloss=.3,h=0.;if(vK<1.5||vK>3.5){${B.skin}}else if(vK<2.5)gloss=.6;else if(vK<3.5){${B.eye ?? ''}}vec3 n=normalize(vN),col;if(h!=0.)n=raised(n,h);${light}}`

/** Ribbons that stand on the bottom and lean with the water, no two plants alike, and near the shore the stems of the bulrushes, which stand up through the surface. A ribbon's number is in `normal`, and with it how it lies across. */
const SWAY = /* glsl */`vec2 sway(vec3 at,float y,float t){return vec2(sin(t*.62+at.x*.42+at.z*.23-y*2.3),cos(t*.47+at.z*.51-at.x*.17-y*1.9))*.62+vec2(sin(t*.21+at.z*.13),sin(t*.17+at.x*.11+2.))*.55+vec2(.34,.16);}`
function weed() {
  const p = [], u = [], m = [], ix = [], R = random(5), N = 9, ROWS = 8
  for (let b = 0; b < N; b++) { const a = b / N * 6.283 + R(), r = .02 + R() * .13, o = p.length / 3, k = R(); for (let i = 0; i <= ROWS; i++) { const y = i / ROWS; for (const s of [-1, 1]) { p.push(cos(a) * r, y, sin(a) * r); u.push(s, a); m.push(b, k, 0) } if (i) { const j = o + i * 2; ix.push(j - 2, j - 1, j + 1, j - 2, j + 1, j) } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.keep = true
  const vertex = /* glsl */`in vec4 iA;in vec4 iB;out vec3 vP,vN;out vec4 vI;out vec2 vY;${SWAY}
    void main(){float y=position.y,reed=iB.y,d=distance(iA.xz,cameraPosition.xz),h1=fract(sin(normal.x*37.7+iB.z*911.3)*4375.85),h2=fract(h1*61.7+normal.y),big=max(clamp((16.5-d)*.8,0.,1.),iB.w);
      float tall=iA.w*big*mix(.42+.58*h1,.80+.20*h1,reed),w=mix(.0095+.0085*h2,.0075+.0045*h2,reed)*mix(1.,1.-.75*y*y,1.-reed)*(1.-.9*pow(y,14.))+d*pix*.55;
      float a=uv.y+iB.x+h1*2.,c=cos(a),s=sin(a);vec2 root=vec2(cos(uv.y+iB.x),sin(uv.y+iB.x))*length(position.xz)*mix(1.,2.4,reed)*(.6+.8*h2),dir=normalize(root+1e-4);
      // Each leans its own way, bends over toward its tip, and the swell runs up it.
      vec2 lean=dir*(.10+.42*h2)*y*y*tall*(1.-reed*.55)+sway(iA.xyz,y,time)*.26*y*y*tall*(1.-reed*.97)+vec2(c,s)*sin(y*5.+h1*6.)*.03*tall*(1.-reed);
      float twist=a+(h2-.5)*2.4*y;vec2 e=vec2(cos(twist),sin(twist));vP=iA.xyz+vec3(root.x+lean.x,y*tall-dot(lean,lean)*.42/max(tall,.1),root.y+lean.y)+vec3(e.x,0.,e.y)*uv.x*w;
      vN=normalize(vec3(-e.y,.35,e.x));vI=vec4(iB.xyz,h1);vY=vec2(y,uv.x);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`
  return many(g, material({
    side: THREE.DoubleSide, vertex, fragment: /* glsl */`in vec3 vP,vN;in vec4 vI;in vec2 vY;${WATER}void main(){if(vP.y>.02)discard;float y=vY.x,k=vI.w,old=texture(tNoise,vec2(k*7.+y*.35,vI.z+y*.11)).a;
      vec3 a=mix(mix(vec3(.050,.068,.016),vec3(.120,.165,.030),y),mix(vec3(.120,.086,.040),vec3(.105,.125,.045),ss(.25,.95,y)),vI.y)*(.70+.70*k);
      a=mix(a,vec3(.135,.090,.036),ss(.47,.62,old+.10*y)*.75);a*=1.-.28*ss(.35,.0,abs(vY.y))*(1.-vI.y);a=mix(a,vec3(.150,.140,.095),ss(.55,.70,texture(tNoise,vP.xz*.9+vP.y*.7).b)*.35); // veins, brown ends, and the dust that settles on all of it
      vec3 n=normalize(vN),v=normalize(vP-cameraPosition),b=beam();if(dot(n,v)>0.)n=-n;n=normalize(n+vec3(0.,.35,0.));vec3 col=lightUnder(a,n,vP,.16);
      // The light comes through the ribbons, more so when you look toward it.
      float near=1.-shaded(vP+vec3(0.,.06,0.),b);col+=a*vec3(1.05,1.25,.45)*(sunIn()*sunny()*.16+daylight()*.16)*(.5+1.6*pow(max(dot(v,b),0.),3.))*near*(1.-vI.y*.8)*exp(LOSS*min(vP.y,0.)*.55);col*=.55+.45*ss(0.,.35,y);${BELOW}}`
  }), 420, {iA: 4, iB: 4}, vertex)
}
/** Low green carpets of stonewort, and the feathery ones that stand taller: stems with rings of thin leaves. */
function feathers() {
  const p = [], u = [], m = [], ix = [], R = random(23)
  for (let b = 0; b < 4; b++) {
    const a = b / 4 * 6.283 + R(), k = R(), o = p.length / 3, r = .15 + R() * .35; for (let i = 0; i <= 5; i++) { for (const s of [-1, 1]) { p.push(cos(a) * r, i / 5, sin(a) * r); u.push(s * .05, 0); m.push(b, k, a) } if (i) { const j = o + i * 2; ix.push(j - 2, j - 1, j + 1, j - 2, j + 1, j) } }
    for (let i = 1; i <= 8; i++) for (let j = 0; j < 5; j++) { const q = p.length / 3, t = j / 5 * 6.283 + i * .5 + R() * .5, y = i / 8.2; for (const [s, l] of [[-.09, .12], [.09, .12], [0, 1]]) { p.push(cos(a) * r, y, sin(a) * r); u.push(s, l * (1 - .55 * y ** 3)); m.push(b, k, t) } ix.push(q, q + 1, q + 2) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.keep = true
  const vertex = /* glsl */`in vec4 iA;in vec4 iB;out vec3 vP;out vec4 vI;out vec2 vY;${SWAY}
    void main(){float y=position.y,d=distance(iA.xz,cameraPosition.xz),h1=fract(sin(normal.x*37.7+iB.z*911.3)*4375.85),tall=iA.w*(.55+.45*h1)*clamp((iB.y-d)*.9,0.,1.),leaf=iB.w*(1.+d*.05),c=cos(iB.x),s=sin(iB.x);vec2 r=mat2(c,s,-s,c)*position.xz*(.30+tall*.35),out_=vec2(cos(normal.z+iB.x),sin(normal.z+iB.x));
      vec2 lean=(r*.9+sway(iA.xyz,y,time)*.22)*y*y*tall;vP=iA.xyz+vec3(r.x+lean.x,y*tall-dot(lean,lean)*.3/max(tall,.1),r.y+lean.y);
      vP+=vec3(out_.x,.42-.5*uv.y,out_.y)*uv.y*leaf*step(.01,tall)+vec3(-out_.y,0.,out_.x)*uv.x*(leaf*.8+d*pix*2.);vI=iB;vY=vec2(y,uv.y);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`
  return many(g, material({
    side: THREE.DoubleSide, vertex, fragment: /* glsl */`in vec3 vP;in vec4 vI;in vec2 vY;${WATER}void main(){float k=texture(tNoise,vP.xz*.35).a;vec3 a=mix(vec3(.030,.048,.012),mix(vec3(.105,.150,.036),vec3(.150,.150,.050),vI.z),vY.x*.65+vY.y*.35)*(.6+.9*k),v=normalize(vP-cameraPosition),b=beam();
      vec3 col=lightUnder(a,normalize(vec3(0.,1.,0.)-v*.5),vP,.05)*(.45+.55*vY.x);col+=a*vec3(1.,1.2,.45)*(sunIn()*sunny()*.12+daylight()*.10)*(.4+1.4*pow(max(dot(v,b),0.),3.))*vY.x*exp(LOSS*min(vP.y,0.)*.55);${BELOW}}`
  }), 260, {iA: 4, iB: 4}, vertex)
}
/** Specks that hang in the water. They fill a box that goes along with you, and one that leaves it on one side comes in on the other. */
function motes() {
  const B = 8, m = many(card(), material({
    transparent: true, depthWrite: false, vertex: /* glsl */`in vec4 iA;out vec3 vP;out vec2 vUv;out float vF;void main(){vUv=uv*2.-1.;vec3 b=vec3(${B}.),w=iA.xyz*b+vec3(sin(time*.11+iA.y*40.)*.4+time*.035,sin(time*.17+iA.x*50.)*.25-time*.006,cos(time*.09+iA.z*30.)*.4),p=cameraPosition+mod(w-cameraPosition,b)-b*.5;vec4 e=viewMatrix*vec4(p,1.);
      float z=-e.z,s=max(iA.w,z*pix*.75);vF=clamp((${B / 2}.-distance(p,cameraPosition))*.8,0.,1.)*clamp((z-.25)*3.,0.,1.)*min(1.,iA.w*iA.w/(s*s)*1.6)*step(p.y,-.03);e.xy+=position.xy*s*2.;vP=p;gl_Position=projectionMatrix*e;}`,
    fragment: `in vec3 vP;in vec2 vUv;in float vF;${WATER}void main(){float r=dot(vUv,vUv);if(r>1.||vF<.01)discard;vec3 b=beam(),col=(daylight()*vec3(.32,.36,.20)+sunIn()*sunny()*vec3(.5,.45,.25)*(.2+3.*net(vP.xz-b.xz/b.y*vP.y)))*exp(LOSS*vP.y*.6);${BELOW}outColor.a=vF*(1.-r)*.55;}`
  }), 900, {iA: 4}), R = random(9); for (let i = 0; i < m.n; i++) m.iA.array.set([R(), R(), R(), .0012 + R() ** 5 * .0055], i * 4); m.mesh.geometry.instanceCount = m.n; m.mesh.renderOrder = 3; return m
}
/** Shafts of light, each from a bright spot of the surface down along the beams. */
function shafts() {
  const B = 22, m = many(card(), material({
    lit: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertex: /* glsl */`in vec4 iA;out vec2 vUv;out vec3 vP;out float vF;${WATER.replace(/vec2 roofed[^]*?\n}\n/, '').replace(/vec3 lightUnder[^]*$/, '')}void main(){vUv=vec2(uv.x*2.-1.,1.-uv.y);vec3 b=beam();float big=1.+lidAt.w,B=${B}.*big;vec2 a=cameraPosition.xz+mod(iA.xy*B+time*.05-cameraPosition.xz,B)-B*.5;vec3 top=vec3(a.x,0.,a.y),p=top-b*vUv.y*mix(5.4,19.5,lidAt.w)/b.y,v=normalize(top-b*2.-cameraPosition),w=normalize(cross(b,v));p+=w*vUv.x*(.05+iA.z*iA.z*.34)*(1.+3.2*lidAt.w)*(1.+vUv.y*.8);
      float d=distance(p,cameraPosition),e=max(abs(a.x-cameraPosition.x),abs(a.y-cameraPosition.z));vF=(.25+.75*pow(.5+.5*sin(time*(.35+iA.w*.5)+iA.z*40.),2.))*smoothstep(B*.5,B*.5-3.*big,e)*exp(-d*mix(.17,.035,lidAt.w))*smoothstep(.5,2.2*big,d);vP=p;gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));}`,
    fragment: `in vec2 vUv;in vec3 vP;in float vF;${WATER}void main(){float x=1.-vUv.x*vUv.x,k=x*x*x*vF*exp(-vUv.y*mix(2.3,1.5,lidAt.w))*ss(0.,.06,vUv.y);if(cityAt.w>.5){vec3 b=beam();k*=1.-above_((vP.xz-b.xz/b.y*vP.y-cityAt.xy)*cityAt.z+.5,-vP.y);}vec3 c=(daylight()*.07+sunIn()*sunny()*.34)*vec3(.78,.95,.50)*k*exposure;outColor=vec4(c,1.);}`
  }), 60, {iA: 4}), R = random(13); for (let i = 0; i < m.n; i++) m.iA.array.set([R(), R(), R(), R()], i * 4); m.mesh.geometry.instanceCount = m.n; m.mesh.renderOrder = 2; return m
}
function bubbles() {
  const m = many(card(), material({
    transparent: true, depthWrite: false, vertex: 'in vec4 iA;out vec3 vP;out vec2 vUv;void main(){vUv=uv*2.-1.;vec4 e=viewMatrix*vec4(iA.xyz,1.);e.xy+=position.xy*2.*max(iA.w,-e.z*pix*.7)*vec2(1.08,.92);vP=iA.xyz;gl_Position=projectionMatrix*e;}',
    fragment: `in vec3 vP;in vec2 vUv;${WATER}void main(){float r=length(vUv);if(r>1.)discard;vec3 day=daylight();float rim=ss(.55,.98,r),spot=ss(.34,.10,length(vUv-vec2(-.3,.42)))+.5*ss(.22,.05,length(vUv-vec2(.34,-.46)));vec3 col=(day*vec3(.42,.52,.36)*(.5+.6*vUv.y)*rim+day*1.5*spot)*exp(LOSS*vP.y*.4);${BELOW}outColor.a=clamp(rim*.75+spot+.05,0.,1.)*ss(1.,.93,r);}`
  }), 160, {iA: 4}); m.mesh.renderOrder = 4; m.list = []; return m
}

/** What your watch calls them, and from how near it knows them. The last two are a long way from home. */
export const MEETS = {
  minnow: ['Western minnows', 'Native', 3.6], perch: ['Western pygmy perch', 'Native', 2.8], nightfish: ['Nightfish', 'Native', 2], cobbler: ['Freshwater cobbler', 'Native', 3], snake: ['Tiger snake', 'Lives here', 4], turtle: ['Oblong turtle', 'Lives here', 4],
  city: ['The lost city', 'Not on Strava', 0], bream: ['Black bream', 'Native, from the river', 8],
  crocodile: ['Saltwater crocodile', '4.6 m, lost', 7.5], shark: ['Great white shark', '6 m, very lost', 9.5]
}
const STILL = ['snag', 'mussel'], OUTSIDE = ['shark', 'crocodile', 'snake'] // whoever may show above the water while your head is out of it
/** The part of the world that is under water. `on` is true while somebody swims. */
export function dive(stage) {
  let made = null, job = null; const known = new Set(), old = new THREE.Color(), WHITE = new THREE.Color()
  function* make() {
    const scene = new THREE.Scene(), rough = yield* grain(), mud = mudMaterial(stage.tex, rough), ground = bottom(mud), hollow = basin(mud), plants = weed(), forest = weed(), dust = motes(), air = bubbles(), feather = feathers(), kinds = {}, above = [], nest = new Nest(2, {head: WATER, end: BELOW}), dark = new THREE.Scene(); scene.matrixWorldAutoUpdate = dark.matrixWorldAutoUpdate = false
    scene.add(nest.mesh, nest.glint, deepness(), ground, hollow, ceiling(), plants.mesh, forest.mesh, feather.mesh, dust.mesh, shafts().mesh, air.mesh); dark.add(plants.shade, feather.shade)
    const t = LID.target = new THREE.WebGLRenderTarget(LID.n, LID.n, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false}); lid.tLid.value = t.texture
    // The city, and the road to it. Both are one shape each. How deep they lie, seen from up the beams, is what their shadows are made of.
    yield; const m = yield* raise(); yield; const sheet = new THREE.CanvasTexture(drawings()); sheet.flipY = false; sheet.anisotropy = 8; const look = material({side: THREE.DoubleSide, uniforms: {arts: {value: sheet}, grain: {value: rough}, artAt: {value: artAt()}}, ...stone(WATER, BELOW)}), down = 'uniform vec4 cityAt,lidAt;uniform vec3 sun;out vec3 vP;vec3 beam(){vec3 s=normalize(vec3(sun.x,max(sun.y,.18),sun.z));s.xz*=.752;return vec3(s.x,sqrt(1.-dot(s.xz,s.xz)),s.z);}'
    yield; const city = new THREE.Mesh(m.shape(), look), way = new THREE.Mesh(new THREE.BufferGeometry(), look), tall = new THREE.Scene(), shade = (g, at, out) => { const q = new THREE.Mesh(g, plain({side: THREE.DoubleSide, uniforms: lid, vertex: down + `void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vec3 b=beam();gl_Position=vec4((vP.xz-b.xz/b.y*vP.y-${at}.xy)*${at}.z*2.,-vP.y/12.-1.,1.);}`, fragment: `in vec3 vP;void main(){outColor=vec4(${out},0.,1.);}`})); q.frustumCulled = false; return q }
    const cityShade = shade(city.geometry, 'cityAt', '-vP.y,0.'), wayShade = shade(way.geometry, 'lidAt', '1.,-vP.y'); for (const q of [city, way, cityShade, wayShade]) q.visible = q.frustumCulled = false; tall.matrixWorldAutoUpdate = false; tall.add(cityShade); scene.add(city, way); dark.add(wayShade); yield; site.walls = new Walls(m.solid)
    CITY.target = new THREE.WebGLRenderTarget(CITY.n, CITY.n, {type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false}); lid.tCity.value = CITY.target.texture
    for (const [id, B] of Object.entries(BEASTS)) {
      yield; const shape = B.shape(), k = kinds[id] = many(shape, material({side: THREE.DoubleSide, vertex: swims(B), fragment: skin(B, `col=lightUnder(a,n,vP,gloss);${BELOW}`)}), B.most, {iA: 4, iB: 4, iC: 2}, swims(B)); k.count = 0; scene.add(k.mesh); dark.add(k.shade)
      if (OUTSIDE.includes(id)) { const m = new THREE.Mesh(k.mesh.geometry, material({side: THREE.DoubleSide, vertex: swims(B), fragment: skin(B, `col=shade(a*.55,n,vP,1.,0.,.3);${OUT}`)})); m.frustumCulled = false; m.visible = false; m.layers.enable(stage.mirror); stage.scene.add(m); above.push(m) }
    }
    EGGS.filter(e => !e.at).forEach((e, i) => nest.paint(i, e.tones)); return {scene, dark, tall, ground, hollow, plants, forest, feather, air, nest, kinds, above, city, way, cityShade, wayShade, ledges: m.ledges, x: 1e9, z: 1e9}
  }
  /** Puts the hole, the city, its weed and the road to it where somebody has gone in. */
  function lay(me) {
    const w = made, {city, way, cityShade, wayShade, forest} = w; w.hollow.userData.lay(); lid.siteAt.value.set(site.x, site.z, site.on ? 1 : 0, 0); for (const q of [city, way, cityShade, wayShade]) { q.visible = site.on; q.matrixWorld.set(site.c, 0, site.s, site.x, 0, 1, 0, FLOOR, -site.s, 0, site.c, site.z, 0, 0, 0, 1) }
    site.road = null; CITY.stamp = ''; lid.cityAt.value.w = site.on ? 1 : 0; forest.mesh.visible = site.on; if (!site.on) return
    const m = road(me.x, me.z, bed); site.road = new Walls(m.solid); way.geometry.dispose(); way.geometry = wayShade.geometry = m.shape()
    // What grows down there stands still, for the water is clear and everybody would see it come and go.
    const R = random(61), list = [], add = (x, y, z, h) => { if (list.length < forest.n) list.push([x, y - .03, z, h]) }; for (const [x, y, z] of w.ledges) if (R() < .75) { const [X, Z] = outside(x, z); add(X, FLOOR + y, Z, .5 + R() * 1.1) }
    for (let k = 0; k < 4000 && list.length < 250; k++) { const a = R() * 2 * PI, r = 32 * Math.sqrt(R()), x = sin(a) * r, z = cos(a) * r; if (hypot(x, z) < 10.6 || Math.abs(x) < 3.4 && z > 0 || .5 + .5 * sin(x * .37 + 1.6 * sin(z * .23)) * cos(z * .31) < R() * .9 + .25 || site.walls.list.some(q => q.y1 > .5 && Walls.off(q, x, z) < .15)) continue; const [X, Z] = outside(x, z); add(X, bed(X, Z), Z, 1 + R() ** 2 * 3.4) }
    for (let k = 0; k < 600 && list.length < forest.n; k++) { const a = R() * 2 * PI, r = rim(a) + (k % 4 ? .3 + R() * 9 : -6.3 + R()), [X, Z] = outside(sin(a) * r, cos(a) * r), y = bed(X, Z); if (cos(a) > .992 || y > -2.2) continue; add(X, y, Z, min(-y - .4, .5 + R() * 1.7)) }
    list.forEach((e, i) => { forest.iA.array.set(e, i * 4); forest.iB.array.set([R() * 6.283, 0, R(), 1], i * 4) }); forest.mesh.geometry.instanceCount = list.length; forest.iA.needsUpdate = forest.iB.needsUpdate = true
  }
  const put = (k, x, y, z, size, r, p, roll, beat, gape, seed) => { if (k.count >= k.n) return; const i = k.count++; k.iA.array.set([x, y, z, size], i * 4); k.iB.array.set([r, p, roll, beat], i * 4); k.iC.array[i * 2] = gape; k.iC.array[i * 2 + 1] = seed }
  const send = k => { k.mesh.geometry.instanceCount = k.count; k.mesh.visible = k.shade.visible = k.count > 0; if (k.count) k.iA.needsUpdate = k.iB.needsUpdate = k.iC.needsUpdate = true }
  const dice = (i, j, k) => { const v = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - floor(v) }, S = 1.05
  /** What grows in a square: 0 is nothing, -1 the stems of bulrushes, and more than 0 weed so many metres high. */
  const grows = remember((i, j) => {
    const X = (i + dice(i, j, 1)) * S, Z = (j + dice(i, j, 2)) * S, y = bed(X, Z); if (y > .05 || within(X, Z) > .92) return 0; if (y > -1.5 && dice(i, j, 3) < (reeds(X, Z) > -.5 ? .9 : .35)) return -1
    const bush = .5 + .5 * sin(X * .31 + 2 * sin(Z * .19)) * cos(Z * .27); return dice(i, j, 4) > bush * bush * 1.15 - .05 ? 0 : min(-y - .12, .45 + dice(i, j, 5) * 1.5 * (.4 + bush))
  }, 64), stands = remember((i, j) => bed((i + dice(i, j, 1)) * S, (j + dice(i, j, 2)) * S), 64)
  /** Sets out what grows and lies about, the same at each place whenever you come by. */
  function plant(w, x, z) {
    w.x = x; w.z = z; const {plants, feather, kinds: {snag, mussel}} = w; let n = 0; const a = floor((x - 17) / S), b = floor((x + 17) / S), c = floor((z - 17) / S), d = floor((z + 17) / S)
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const h = grows(i, j); if (!h || n >= plants.n) continue; const X = (i + dice(i, j, 1)) * S, Z = (j + dice(i, j, 2)) * S; if (hypot(X - x, Z - z) > 17) continue
      plants.iA.array.set([X, stands(i, j) - .02, Z, h < 0 ? 2.6 : h], n * 4); plants.iB.array.set([dice(i, j, 6) * 6.283, h < 0 ? 1 : 0, dice(i, j, 7), 0], n * 4); n++
    }
    plants.mesh.geometry.instanceCount = n; plants.iA.needsUpdate = plants.iB.needsUpdate = true; snag.count = 0
    for (let j = floor((z - 18) / 7); j <= floor((z + 18) / 7); j++) for (let i = floor((x - 18) / 7); i <= floor((x + 18) / 7); i++) { const X = (i + dice(i, j, 11)) * 7, Z = (j + dice(i, j, 12)) * 7, y = bed(X, Z); if (dice(i, j, 13) < .5 && y < -1.6 && within(X, Z) < .3 && hypot(X - x, Z - z) < 18) put(snag, X, y, Z, .7 + dice(i, j, 14) * .9, dice(i, j, 15) * 6.283, 0, 0, 0, 0, dice(i, j, 16)) } send(snag)
    // Carpets of stonewort, with a taller one here and there, and the mussels of these lakes, half in the silt.
    const F = .52, near = 9.5, list = []; for (let j = floor((z - 13) / F); j <= floor((z + 13) / F); j++) for (let i = floor((x - 13) / F); i <= floor((x + 13) / F); i++) {
      const X = (i + dice(i, j, 21)) * F, Z = (j + dice(i, j, 22)) * F, d = hypot(X - x, Z - z), lush = .5 + .5 * sin(X * .47 + 1.7 * cos(Z * .33)) * sin(Z * .41 + 1.1 * sin(X * .29)), tall = dice(i, j, 23) < .07; if (d > (tall ? 13 : near) || dice(i, j, 24) > (tall ? .5 : lush * lush * .95 - .12)) continue
      const y = bed(X, Z); if (y > -.55 || y < -5.6 && (tall || dice(i, j, 28) > .3)) continue; list.push([d, X, y - .015, Z, tall ? min(-y - .2, .45 + dice(i, j, 25) * .8) : .06 + dice(i, j, 25) * .15, dice(i, j, 26) * 6.283, tall ? 14 : 10.5, dice(i, j, 27), tall ? .075 : .042])
    }
    list.sort((a, b) => a[0] - b[0]); n = min(list.length, feather.n); for (let k = 0; k < n; k++) { const e = list[k]; feather.iA.array.set([e[1], e[2], e[3], e[4]], k * 4); feather.iB.array.set([e[5], e[6], e[7], e[8]], k * 4) } feather.mesh.geometry.instanceCount = n; feather.iA.needsUpdate = feather.iB.needsUpdate = true
    mussel.count = 0; for (let j = floor((z - 7) / .9); j <= floor((z + 7) / .9); j++) for (let i = floor((x - 7) / .9); i <= floor((x + 7) / .9); i++) { const X = (i + dice(i, j, 31)) * .9, Z = (j + dice(i, j, 32)) * .9; if (dice(i, j, 33) < .30 && hypot(X - x, Z - z) < 7) { const y = bed(X, Z); if (y < -.8) put(mussel, X, y + .008, Z, .8 + dice(i, j, 34) * .5, dice(i, j, 35) * 6.283, -.5 - dice(i, j, 36) * .5, dice(i, j, 37) - .5, 0, 0, dice(i, j, 38)) } } send(mussel)
  }
  function blow(n, x, y, z, wide, size = .006) { const {list} = made.air; for (let i = 0; i < n && list.length < made.air.n; i++) list.push({x: x + (Math.random() - .5) * wide, y: y + (Math.random() - .5) * wide, z: z + (Math.random() - .5) * wide, r: size * (.35 + Math.random() ** 2 * 1.6), s: Math.random() * 9, v: 0}) }
  const out = {
    eggs: EGGS.filter(e => !e.at).map(e => ({...e, at: null})), on: false, life: null, after: 0, me: null, seen: known, site,
    get scene() { return made.scene },
    /** Whether the picture is one from under water. */
    down: p => out.on && p.y < 0,
    /** How far the eye opens down there, and more so before the sun is up. */
    get eye() { return 1.55 + .8 * smooth(1, -2.5, sunAt.alt) + lid.lidAt.value.w * (.08 + 1.05 * smooth(-3, -17, stage.camera.position.y)) },
    /** Has it all made and its programs prepared, in good time and a few milliseconds at once, for somebody may be running along the shore meanwhile. With `now` it is done when this returns. */
    ready(now = false) {
      if (made) return; job ??= make(); const from = performance.now(); let r; do r = job.next(); while (!r.done && (now || performance.now() - from < 3)); if (!r.done) return void setTimeout(out.ready, 30)
      made = r.value; for (const k in made.kinds) made.kinds[k].mesh.geometry.instanceCount = 1; const {renderer, camera} = stage; for (const o of [made.scene, ...made.above]) renderer.compileAsync(o, camera, stage.scene).catch(() => {})
    },
    begin(me, dir) { out.ready(true); out.eggs[0].at = null; settle(me.x, me.z, dir); lay(me); out.on = true; out.look = 0; out.life ??= new Life(); out.life.begin(me, dir); made.x = 1e9; made.ground.userData.follow(me.x, me.z, true); made.air.list.length = 0 },
    /** Out of the water again. The shark makes off, for whoever looks back. */
    end() { if (!out.on) return; const {shark: s} = out.life; out.on = false; out.after = 6; Object.assign(s, {state: 'goes', until: 1e9, tx: s.x + sin(s.h) * 30, tz: s.z - cos(s.h) * 30}) },
    blow: (n, wide = .5, size) => { const p = stage.camera.position, e = stage.camera.matrixWorld.elements; if (made) blow(n, p.x - e[8] * .5, p.y - e[9] * .5 - .1, p.z - e[10] * .5, wide, size) },
    /** One frame. `me` is {x, y, z, h, v, up}. Gives back what is new: `rush`, or the name of somebody you have not met. */
    step(dt, me) {
      // Whoever swims a long way across the lake finds the hole ahead of them again, and whoever went in where there was no room for it, as soon as there is.
      out.me = me; if ((out.look += dt) > 1.5) { out.look = 0; if (settle(me.x, me.z, me.h)) { lay(me); made.x = 1e9 } }
      const {life} = out, news = {rush: life.step(dt, me) === 'rush', met: null}, {kinds, air} = made; made.ground.userData.follow(me.x, me.z); if (hypot(me.x - made.x, me.z - made.z) > 1.2) plant(made, me.x, me.z)
      const S = sin(me.h), C = -cos(me.h), sees = (x, y, z, far) => { const dx = x - me.x, dz = z - me.z, d = hypot(dx, y - me.y, dz); return d < far && (dx * S + dz * C) > d * .72 }
      for (const id in kinds) if (!STILL.includes(id)) kinds[id].count = 0
      for (const s of life.shoals) { if (s.off) continue; for (const f of s.list) put(kinds[s.kind], f.x, f.y, f.z, f.size, PI - f.h, f.p, 0, f.beat, 0, f.s); if (!known.has(s.kind) && sees(s.x, s.y, s.z, MEETS[s.kind][2])) news.met = s.kind }
      for (const a of life.solo) { if (!a.on) continue; put(kinds[a.kind], a.x, a.y, a.z, a.size, PI - a.h, a.p, a.r, a.beat, a.gape, a.long); if (!known.has(a.kind) && sees(a.x, a.y, a.z, MEETS[a.kind][2] + (me.up ? 4 : 0)) && (!me.up || a.kind !== 'turtle' && a.y > -1)) news.met = a.kind }
      // A school of bream goes round the feet of the great statue, and another the other way round the tower.
      if (lid.lidAt.value.w > 0 && site.on) { const t = life.time; for (let i = 0; i < 92; i++) {
        const far = i > 57, g = dice(i, 3, 1), e = dice(i, 5, 2), way = far ? -1 : 1, r = (far ? 3.6 : 4.4) + 2.4 * g + .5 * sin(t * .31 + i), a = way * (t * (.20 + .02 * sin(i)) * (far ? 1.2 : 1) + (far ? dice(i, 7, 3) * 6.283 : dice(i, 7, 3) * 3.6)), y = (far ? 11 : 9.2) + (e - .5) * 3 + .5 * sin(a * 2 + t * .1), [X, Z] = outside((far ? -16.9 : 0) + sin(a) * r, (far ? -15.6 : 0) + cos(a) * r)
        let x = X, z = Z, Y = FLOOR + y; const dx = x - me.x, dy = Y - me.y, dz = z - me.z, d = hypot(dx, dy, dz); if (d < 1.9) { const k = (1.9 - d) * .75 / max(d, .05); x += dx * k; z += dz * k; Y += dy * k } const h = Math.atan2(cos(a) * site.c - sin(a) * site.s, cos(a) * site.s + sin(a) * site.c) + (way < 0 ? PI : 0)
        put(kinds.bream, x, Y, z, .24 + .11 * e, PI - h, .06 * sin(t * .7 + i), .05 * way, t * (7 + 2 * g) + i * 2, 0, g); if (!known.has('bream') && i % 9 === 0 && sees(x, Y, z, MEETS.bream[2])) news.met = 'bream' } }
      for (const id in kinds) if (!STILL.includes(id)) send(kinds[id])
      if (!news.met && !known.has('city') && site.on && !me.up) { const [u, v] = inside(me.x, me.z), r = hypot(u, v); if (r < rim(Math.atan2(u, v)) - 3 && ((site.x - me.x) * S + (site.z - me.z) * C) > r * .5) news.met = 'city' }
      // The egg by the crocodile lies on the side you come from. It stays there when the crocodile goes, until you are too far off to see it. The other is in the temple, whenever there is one.
      const [e, f] = out.eggs, c = life.croc; if (c.on && c.state === 'lies' && (!e.at || hypot(e.at.x - me.x, e.at.z - me.z) > 45)) { const s = Math.sign((me.x - c.x) * cos(c.h) + (me.z - c.z) * sin(c.h)) || 1, x = c.x + cos(c.h) * .95 * s + sin(c.h) * .5, z = c.z + sin(c.h) * .95 * s - cos(c.h) * .5; e.at = new THREE.Vector3(x, bed(x, z) - .008, z) }
      if (!site.on) f.at = null; else { const [x, z] = outside(1.30, -18.48); (f.at ??= new THREE.Vector3()).set(x, FLOOR + 1.735, z) }
      made.nest.show(true); out.eggs.forEach((q, i) => { if (q.at) stage.eggs.draw(made.nest, i, q, q.at, me, dt); else made.nest.set(i, 0, -99, 0, 0, 0, 0, 0, 0) })
      let n = 0; for (const b of air.list) { b.v += (.16 + min(.22, b.r * 14) - b.v) * min(1, dt * 5); b.y += b.v * dt; b.x += sin(life.time * 5 + b.s) * .05 * dt; b.z += cos(life.time * 4.3 + b.s) * .05 * dt; if (b.y < -b.r) { air.iA.array.set([b.x, b.y, b.z, b.r], n * 4); air.list[n++] = b } } air.list.length = air.mesh.geometry.instanceCount = n; air.iA.needsUpdate = true; air.mesh.visible = n > 0
      return news
    },
    /** The shadows down there, drawn anew for each picture before it is painted. */
    shade(renderer) {
      if (!made) return; const p = stage.camera.position, s = U.sun.value, l = hypot(s.x, Math.max(s.y, .18), s.z), bx = s.x / l * .752, bz = s.z / l * .752, by = Math.sqrt(1 - bx * bx - bz * bz), k = LID.wide / LID.n, y = min(p.y, 0) - 1.2, at = lid.lidAt.value
      at.x = Math.round((p.x - bx / by * y) / k) * k; at.y = Math.round((p.z - bz / by * y) / k) * k; at.w = within(p.x, p.z); const stamp = [site.n, (bx * 250) | 0, (bz * 250) | 0].join(), was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.getClearColor(old); const alpha = renderer.getClearAlpha()
      renderer.autoClear = true; if (site.on && stamp !== CITY.stamp) { CITY.stamp = stamp; lid.cityAt.value.set(site.x + bx / by * 12, site.z + bz / by * 12, 1 / CITY.wide, 1); renderer.setClearColor(WHITE.setRGB(99, 99, 99), 1); renderer.setRenderTarget(CITY.target); renderer.render(made.tall, stage.camera) } renderer.setClearColor(0, 0); renderer.setRenderTarget(LID.target); renderer.render(made.dark, stage.camera); renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.setClearColor(old, alpha)
    },
    /** What there is to hear: how near the shark is, the crocodile when it is on its way, and a shoal that bolts, each from 0 to 1 and with the side it is on. */
    ears(yaw) {
      const o = {dread: 0, side: 0, croc: 0, crocSide: 0, bolt: 0, boltSide: 0, deep: lid.lidAt.value.w}, L = out.life; if (!out.on || !L) return o; const p = stage.camera.position, far = a => hypot(a.x - p.x, a.y - p.y, a.z - p.z), side = a => sin(Math.atan2(a.x - p.x, p.z - a.z) - yaw), {shark: s, croc: c} = L
      if (s.on) { o.dread = smooth(13, 3.5, far(s)) * (s.state === 'comes' ? 1 : .45); o.side = side(s) } if (c.on) { o.croc = smooth(9, 3, far(c)) * (c.state === 'goes' ? 1 : .55); o.crocSide = side(c) }
      for (const q of L.shoals) if (!q.off && q.scare > o.bolt && far(q) < 5) { o.bolt = q.scare; o.boltSide = side(q) } return o
    },
    update(camera, dt) { if (!made) return; if (!out.on && out.after > 0) { out.after -= min(dt, .1); out.step(min(dt, .1), {...out.me, up: true}) } const show = (out.on || out.after > 0) && camera.position.y >= 0; for (const m of made.above) m.visible = show && m.geometry.instanceCount > 0 }
  }
  return out
}
