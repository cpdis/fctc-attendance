// The lake from below. It is a scene of its own, painted instead of the other one while your eyes are under water, so it costs nothing on the lap. It is not even
// made before somebody goes exploring. Where everybody down there is going is in src/swim.js, and what they look like in src/beasts.js.
import * as THREE from 'three'
import {FINISH, OUT, material, sunAt} from './light.js'
import {BEASTS} from './beasts.js'
import {Life, bed} from './swim.js'
import {random, reeds, smooth} from './world.js'

const {sin, cos, PI, floor, min, hypot} = Math
const CELL = .8, SIDE = 64 // the squares the bottom is made of: how wide, and how many each way
/** The light down there. The water of these lakes is the colour of weak tea, from the leaves, so blue goes first and green comes farthest. */
const WATER = /* glsl */`
const vec3 LOSS=vec3(.178,.130,.196);
vec3 daylight(){return zenith*1.15+horizon*.9+glow*.12+sunCol*(.03+.6*max(sun.y,0.));}
// Whatever way the sun stands, under water its light comes down steeply.
vec3 beam(){vec3 s=normalize(vec3(sun.x,max(sun.y,.18),sun.z));s.xz*=.752;return vec3(s.x,sqrt(1.-dot(s.xz,s.xz)),s.z);}
float sunny(){return ss(-.02,.09,sun.y);}
// The bright net that small waves throw on everything below them.
float net(vec2 p){float t=time;p+=(vec2(texture(tNoise,p*.05+t*.009).r,texture(tNoise,p*.05-t*.008+.4).g)-.5)*.9;
  float a=texture(tNoise,p*.150+vec2(t*.021,t*.012)).r,b=texture(tNoise,p*.171-vec2(t*.015,-t*.019)+.37).g,c=max(1.-abs(a-b)*2.7,0.),d=texture(tNoise,p*.118-vec2(-t*.011,t*.016)+.71).r,e=texture(tNoise,p*.139+vec2(t*.013,-t*.017)+.13).g,f=max(1.-abs(d-e)*2.7,0.);c*=c;f*=f;return .62*(c*c*c+f*f*f)*(.45+.55*max(c,f))+.10*c*f;}
vec3 murk(vec3 d,float y){
  vec3 c=mix(vec3(.0105,.0130,.0075),vec3(.056,.074,.043),ss(-.95,.12,d.y));c=mix(c,vec3(.175,.205,.120),ss(.05,1.,d.y));
  float m=max(dot(d,beam()),0.);return (c*daylight()+vec3(.17,.155,.075)*sunCol*sunny()*(.05*m*m+.10*pow(m,9.)))*exp(LOSS*min(y,0.)*.42);
}
vec3 through(vec3 c,vec3 p){vec3 d=p-cameraPosition;float l=length(d);return mix(murk(d/max(l,.001),(p.y+cameraPosition.y)*.5),c,exp(-LOSS*l));}
vec3 lightUnder(vec3 a,vec3 n,vec3 p,float gloss){
  vec3 b=beam(),v=normalize(cameraPosition-p),day=daylight();float l=distance(cameraPosition,p),w=mix(net(p.xz-b.xz/b.y*p.y),.16,ss(5.,13.,l)),s=max(dot(n,b),0.);
  vec3 sunlit=(sunCol*vec3(.66,.90,1.10)*sunny()+day*.34)*(.42+1.75*w);
  vec3 c=a*(day*mix(vec3(.095,.108,.068),vec3(.64,.69,.48),ss(-1.,1.,n.y))+sunlit*(s+.10*(n.y+1.)));
  c+=sunlit*gloss*pow(max(dot(n,normalize(b+v)),0.),36.)*.5;float f=pow(1.-max(dot(n,v),0.),4.);c+=murk(reflect(-v,n),p.y)*f*gloss*.5;
  return c*exp(LOSS*min(p.y,0.)*.62);
}`
const BELOW = 'col=through(col,vP);' + FINISH

/** Remembers `f` for the squares of a grid round you, so that going on asks for one new row at a time. */
function remember(f, N = 128) { const known = new Float32Array(N * N), who = new Int32Array(N * N).fill(1 << 30); return (i, j) => { const k = (j & N - 1) * N + (i & N - 1), id = i * 8192 + j; if (who[k] !== id) { who[k] = id; known[k] = f(i, j) } return known[k] } }
/** The bottom, in squares round you. */
function bottom(tex) {
  const n = SIDE + 1, g = new THREE.PlaneGeometry(1, 1, SIDE, SIDE), at = g.attributes.position, high = remember((i, j) => bed(i * CELL, j * CELL)); let I = 1e9, J = 1e9; at.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage)
  const mesh = new THREE.Mesh(g, material({
    side: THREE.DoubleSide, uniforms: {floor_: {value: tex.floor}, litter_n: {value: tex.litter_n}}, vertex: 'out vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
    fragment: /* glsl */`in vec3 vP,vN;uniform sampler2D floor_,litter_n;${WATER}
    void main(){vec2 p=vP.xz;float a=texture(tNoise,p*.021).a,b=texture(tNoise,p*.063+.3).a,c=texture(tNoise,p*.31).r,l=distance(cameraPosition,vP);
      vec3 leaf=texture(floor_,p*.31).rgb;leaf*=leaf;leaf=mix(vec3(dot(leaf,vec3(.35,.5,.15))),leaf,.35)*vec3(1.02,.80,.52);
      vec3 silt=mix(vec3(.115,.094,.056),vec3(.175,.148,.092),b)*(.80+.4*c),weed=mix(vec3(.030,.044,.010),vec3(.085,.105,.022),c);
      float leaves=ss(.40,.56,a+(c-.5)*.16),moss=ss(.50,.64,b+(c-.5)*.22+.10*ss(-3.2,-1.,vP.y));
      vec3 n=texture(litter_n,p*.31).xyz*2.-1.,col=mix(mix(silt,leaf*1.15,leaves*.85),weed,moss*.8);n=normalize(normalize(vN)+vec3(n.x,0.,n.y)*mix(.35,.9,leaves)*ss(9.,2.,l));
      col=lightUnder(col,n,vP,.05);${BELOW}}`
  })); mesh.frustumCulled = false
  mesh.userData.follow = (x, z, all) => {
    const i0 = Math.round(x / CELL) - SIDE / 2, j0 = Math.round(z / CELL) - SIDE / 2; if (i0 === I && j0 === J && !all) return; I = i0; J = j0; const P = at.array, V = g.attributes.normal.array; let k = 0
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) { const a = i0 + i, b = j0 + j; P[k] = a * CELL; P[k + 1] = high(a, b); P[k + 2] = b * CELL; const u = high(a - 1, b) - high(a + 1, b), w = high(a, b - 1) - high(a, b + 1), l = hypot(u, 2 * CELL, w); V[k] = u / l; V[k + 1] = 2 * CELL / l; V[k + 2] = w / l }
    at.needsUpdate = g.attributes.normal.needsUpdate = true
  }
  return mesh
}
/** The surface from below. Straight up you look out, through a round window: beyond some forty-nine degrees all of it is a mirror. */
function ceiling() {
  const g = new THREE.PlaneGeometry(90, 90, 30, 30); g.rotateX(PI / 2); const m = new THREE.Mesh(g, material({
    side: THREE.DoubleSide, vertex: 'out vec3 vP;void main(){vP=vec3(position.x+cameraPosition.x,0.,position.z+cameraPosition.z);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
    fragment: /* glsl */`in vec3 vP;${WATER}
    vec2 wave(vec2 p,float t){float e=.0136;vec2 q=p*.125+vec2(t,t*.6)*.125;float a=texture(tNoise,q).a;return vec2(a-texture(tNoise,q+vec2(e,0.)).a,a-texture(tNoise,q+vec2(0.,e)).a)*9.;}
    void main(){vec3 v=normalize(vP-cameraPosition);float l=distance(vP,cameraPosition);vec2 r=(wave(vP.xz*.9,time*.16)*.55+wave(vP.xz*vec2(3.1,2.6),-time*.26)*.45)*.34*mix(1.,.5,ss(4.,16.,l));
      vec3 n=normalize(vec3(r.x,-1.,r.y)),out_=refract(v,n,1.333),back=reflect(v,n);back.y=-abs(back.y);float f=1.;vec3 sky=vec3(0.);
      if(dot(out_,out_)>.1){out_.y=max(out_.y,.01);f=.02+.98*pow(1.-clamp(dot(out_,-n),0.,1.),5.);float bank=.10+.20*texture(tNoise,vec2(atan(out_.x,out_.z)*.35,.2)).a;
        sky=mix(vec3(.030,.040,.018)*daylight(),skyBase(out_),ss(bank-.05,bank+.05,out_.y))+sunCol*pow(max(dot(out_,sun),0.),260.)*3.*sunny();}
      vec3 col=mix(sky,murk(back,-1.2)*1.25+vec3(.018,.020,.008)*daylight(),clamp(f,0.,1.));${BELOW}}`
  })); m.frustumCulled = false; return m
}
/** What there is where there is nothing: the colour of the water. */
function deepness() { const m = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16), material({side: THREE.BackSide, depthWrite: false, vertex: 'out vec3 vP;void main(){vP=position+cameraPosition;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}', fragment: `in vec3 vP;${WATER}void main(){vec3 col=murk(normalize(vP-cameraPosition),cameraPosition.y*.6);${FINISH}}`})); m.frustumCulled = false; m.renderOrder = -1; return m }

/** Many of one thing in one draw: the shape, and what each of them brings along. */
function many(shape, mat, n, sizes) {
  const g = new THREE.InstancedBufferGeometry(); for (const k in shape.attributes) if (k !== 'uv' || shape.keep) g.setAttribute(k, shape.attributes[k]); g.setIndex(shape.index); g.instanceCount = 0; const out = {n}
  for (const [k, size] of Object.entries(sizes)) { const a = out[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) } out.mesh = new THREE.Mesh(g, mat); out.mesh.frustumCulled = false; return out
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
  void main(){vec3 q=vQ,a=vC;float gloss=.3,h=0.;if(vK<1.5){${B.skin}}else if(vK<2.5)gloss=.6;else if(vK<3.5){${B.eye ?? ''}}vec3 n=normalize(vN),col;if(h!=0.)n=raised(n,h);${light}}`

/** Weed that stands on the bottom and leans with the water, and near the shore the stems of the bulrushes, which stand up through the surface. */
function weed() {
  const p = [], u = [], ix = [], R = random(5); for (let b = 0; b < 8; b++) { const a = b / 8 * 6.283 + R(), r = .03 + R() * .15, t = R() * PI, h = .55 + R() * .45, o = p.length / 3; for (let k = 0; k <= 6; k++) { const y = k / 6, w = .5 * (1 - y ** 3 * .85); for (const s of [-1, 1]) { p.push(cos(a) * r, y * h, sin(a) * r); u.push(s * w * cos(t), s * w * sin(t)) } if (k) { const i = o + k * 2; ix.push(i - 2, i - 1, i + 1, i - 2, i + 1, i) } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.keep = true
  return many(g, material({
    side: THREE.DoubleSide, vertex: /* glsl */`in vec4 iA;in vec4 iB;out vec3 vP;out vec4 vI;out float vY;
    void main(){float y=position.y,reed=iB.y,c=cos(iB.x),s=sin(iB.x),d=distance(iA.xz,cameraPosition.xz),h=iA.w*clamp((16.5-d)*.8,0.,1.),w=mix(.017,.013,reed)+d*pix*.6;vec2 q=position.xz*mix(1.,1.9,reed),e=uv*w;q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);e=vec2(e.x*c-e.y*s,e.x*s+e.y*c);
      vec2 lean=(vec2(sin(time*.55+iA.x*.7+y*2.1),cos(time*.43+iA.z*.8+y*1.7))*.16+vec2(.10,.05)+position.xz*1.1)*y*y*h*(1.-reed*.96);vP=iA.xyz+vec3(q.x+e.x+lean.x,y*h-dot(lean,lean)*.35/max(h,.1),q.y+e.y+lean.y);vI=iB;vY=y;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
    fragment: /* glsl */`in vec3 vP;in vec4 vI;in float vY;${WATER}void main(){if(vP.y>.02)discard;vec3 a=mix(mix(vec3(.055,.070,.014),vec3(.150,.185,.034),vY),mix(vec3(.085,.066,.030),vec3(.120,.145,.050),ss(.1,.8,vY)),vI.y)*(.6+.8*vI.z);a=mix(a,vec3(.10,.075,.035),ss(.5,.9,vnoise(vP.xz*5.+vP.y*9.))*.5);
      vec3 col=lightUnder(a,normalize(vec3(sin(vI.x*3.),.9,cos(vI.x*3.))),vP,.12)*(.55+.45*vY);float back=pow(max(dot(normalize(vP-cameraPosition),beam()),0.),3.);col+=a*sunCol*sunny()*back*.5;${BELOW}}`
  }), 420, {iA: 4, iB: 4})
}
/** Specks that hang in the water. They fill a box that goes along with you, and one that leaves it on one side comes in on the other. */
function motes() {
  const B = 8, m = many(card(), material({
    transparent: true, depthWrite: false, vertex: /* glsl */`in vec4 iA;out vec3 vP;out vec2 vUv;out float vF;void main(){vUv=uv*2.-1.;vec3 b=vec3(${B}.),w=iA.xyz*b+vec3(sin(time*.11+iA.y*40.)*.4+time*.035,sin(time*.17+iA.x*50.)*.25-time*.006,cos(time*.09+iA.z*30.)*.4),p=cameraPosition+mod(w-cameraPosition,b)-b*.5;vec4 e=viewMatrix*vec4(p,1.);
      float z=-e.z,s=max(iA.w,z*pix*.75);vF=clamp((${B / 2}.-distance(p,cameraPosition))*.8,0.,1.)*clamp((z-.25)*3.,0.,1.)*min(1.,iA.w*iA.w/(s*s)*1.6)*step(p.y,-.03);e.xy+=position.xy*s*2.;vP=p;gl_Position=projectionMatrix*e;}`,
    fragment: `in vec3 vP;in vec2 vUv;in float vF;${WATER}void main(){float r=dot(vUv,vUv);if(r>1.||vF<.01)discard;vec3 b=beam(),col=(daylight()*vec3(.32,.36,.20)+sunCol*sunny()*vec3(.5,.45,.25)*(.2+3.*net(vP.xz-b.xz/b.y*vP.y)))*exp(LOSS*vP.y*.6);${BELOW}outColor.a=vF*(1.-r)*.55;}`
  }), 900, {iA: 4}), R = random(9); for (let i = 0; i < m.n; i++) m.iA.array.set([R(), R(), R(), .0012 + R() ** 5 * .0055], i * 4); m.mesh.geometry.instanceCount = m.n; m.mesh.renderOrder = 3; return m
}
/** Shafts of light, each from a bright spot of the surface down along the beams. */
function shafts() {
  const B = 22, m = many(card(), material({
    lit: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertex: /* glsl */`in vec4 iA;out vec2 vUv;out float vF;${WATER}void main(){vUv=vec2(uv.x*2.-1.,1.-uv.y);vec3 b=beam();vec2 a=cameraPosition.xz+mod(iA.xy*${B}.+time*.05-cameraPosition.xz,${B}.)-${B / 2}.;vec3 top=vec3(a.x,0.,a.y),p=top-b*vUv.y*5.4/b.y,v=normalize(top-b*2.-cameraPosition),w=normalize(cross(b,v));p+=w*vUv.x*(.05+iA.z*iA.z*.34)*(1.+vUv.y*.8);
      float d=distance(p,cameraPosition),e=max(abs(a.x-cameraPosition.x),abs(a.y-cameraPosition.z));vF=(.25+.75*pow(.5+.5*sin(time*(.35+iA.w*.5)+iA.z*40.),2.))*smoothstep(${B / 2}.,${B / 2 - 3}.,e)*exp(-d*.17)*smoothstep(.5,2.2,d);gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));}`,
    fragment: `in vec2 vUv;in float vF;${WATER}void main(){float x=1.-vUv.x*vUv.x,k=x*x*x*vF*exp(-vUv.y*2.3)*ss(0.,.06,vUv.y);vec3 c=(daylight()*.05+sunCol*sunny()*.17)*vec3(.72,.95,.55)*k*exposure;outColor=vec4(c,1.);}`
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
  crocodile: ['Saltwater crocodile', '4.6 m, lost', 7.5], shark: ['Great white shark', '6 m, very lost', 9.5]
}
const OUTSIDE = ['shark', 'crocodile', 'snake'] // whoever may show above the water while your head is out of it
/** The part of the world that is under water. `on` is true while somebody swims. */
export function dive(stage) {
  let made = null; const known = new Set()
  function make() {
    const scene = new THREE.Scene(), ground = bottom(stage.tex), plants = weed(), dust = motes(), air = bubbles(), kinds = {}, above = []; scene.matrixWorldAutoUpdate = false
    scene.add(deepness(), ground, ceiling(), plants.mesh, dust.mesh, shafts().mesh, air.mesh)
    for (const [id, B] of Object.entries(BEASTS)) {
      const shape = B.shape(), k = kinds[id] = many(shape, material({side: THREE.DoubleSide, vertex: swims(B), fragment: skin(B, `col=lightUnder(a,n,vP,gloss);${BELOW}`)}), B.most, {iA: 4, iB: 4, iC: 2}); k.count = 0; scene.add(k.mesh)
      if (OUTSIDE.includes(id)) { const m = new THREE.Mesh(k.mesh.geometry, material({side: THREE.DoubleSide, vertex: swims(B), fragment: skin(B, `col=shade(a*.55,n,vP,1.,0.,.3);${OUT}`)})); m.frustumCulled = false; m.visible = false; m.layers.enable(stage.mirror); stage.scene.add(m); above.push(m) }
    }
    return {scene, ground, plants, air, kinds, above, x: 1e9, z: 1e9}
  }
  const put = (k, x, y, z, size, r, p, roll, beat, gape, seed) => { if (k.count >= k.n) return; const i = k.count++; k.iA.array.set([x, y, z, size], i * 4); k.iB.array.set([r, p, roll, beat], i * 4); k.iC.array[i * 2] = gape; k.iC.array[i * 2 + 1] = seed }
  const send = k => { k.mesh.geometry.instanceCount = k.count; k.mesh.visible = k.count > 0; if (k.count) k.iA.needsUpdate = k.iB.needsUpdate = k.iC.needsUpdate = true }
  const dice = (i, j, k) => { const v = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - floor(v) }, S = 1.05
  /** What grows in a square: 0 is nothing, -1 the stems of bulrushes, and more than 0 weed so many metres high. */
  const grows = remember((i, j) => {
    const X = (i + dice(i, j, 1)) * S, Z = (j + dice(i, j, 2)) * S, y = bed(X, Z); if (y > .05) return 0; if (y > -1.5 && dice(i, j, 3) < (reeds(X, Z) > -.5 ? .9 : .35)) return -1
    const bush = .5 + .5 * sin(X * .31 + 2 * sin(Z * .19)) * cos(Z * .27); return dice(i, j, 4) > bush * bush * 1.15 - .05 ? 0 : min(-y - .12, .45 + dice(i, j, 5) * 1.5 * (.4 + bush))
  }, 64), stands = remember((i, j) => bed((i + dice(i, j, 1)) * S, (j + dice(i, j, 2)) * S), 64)
  /** Sets out what grows and lies about, the same at each place whenever you come by. */
  function plant(w, x, z) {
    w.x = x; w.z = z; const {plants, kinds: {snag}} = w; let n = 0; const a = floor((x - 17) / S), b = floor((x + 17) / S), c = floor((z - 17) / S), d = floor((z + 17) / S)
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const h = grows(i, j); if (!h || n >= plants.n) continue; const X = (i + dice(i, j, 1)) * S, Z = (j + dice(i, j, 2)) * S; if (hypot(X - x, Z - z) > 17) continue
      plants.iA.array.set([X, stands(i, j) - .02, Z, h < 0 ? 2.6 : h], n * 4); plants.iB.array.set([dice(i, j, 6) * 6.283, h < 0 ? 1 : 0, dice(i, j, 7), 0], n * 4); n++
    }
    plants.mesh.geometry.instanceCount = n; plants.iA.needsUpdate = plants.iB.needsUpdate = true; snag.count = 0
    for (let j = floor((z - 18) / 7); j <= floor((z + 18) / 7); j++) for (let i = floor((x - 18) / 7); i <= floor((x + 18) / 7); i++) { const X = (i + dice(i, j, 11)) * 7, Z = (j + dice(i, j, 12)) * 7, y = bed(X, Z); if (dice(i, j, 13) < .5 && y < -1.6 && hypot(X - x, Z - z) < 18) put(snag, X, y, Z, .7 + dice(i, j, 14) * .9, dice(i, j, 15) * 6.283, 0, 0, 0, 0, dice(i, j, 16)) } send(snag)
  }
  function blow(n, x, y, z, wide, size = .006) { const {list} = made.air; for (let i = 0; i < n && list.length < made.air.n; i++) list.push({x: x + (Math.random() - .5) * wide, y: y + (Math.random() - .5) * wide, z: z + (Math.random() - .5) * wide, r: size * (.35 + Math.random() ** 2 * 1.6), s: Math.random() * 9, v: 0}) }
  const out = {
    on: false, life: null, after: 0, me: null, seen: known,
    get scene() { return made.scene },
    /** Whether the picture is one from under water. */
    down: p => out.on && p.y < 0,
    /** How far the eye opens down there, and more so before the sun is up. */
    get eye() { return 1.55 + .8 * smooth(1, -2.5, sunAt.alt) },
    /** Has it all made and its programs prepared, in good time and while nothing else is going on. */
    ready() { if (made) return; made = make(); for (const k in made.kinds) made.kinds[k].mesh.geometry.instanceCount = 1; const {renderer, camera} = stage; for (const o of [made.scene, ...made.above]) renderer.compileAsync(o, camera, stage.scene).catch(() => {}) },
    begin(me, dir) { out.ready(); out.on = true; out.life ??= new Life(); out.life.begin(me, dir); made.x = 1e9; made.ground.userData.follow(me.x, me.z, true); made.air.list.length = 0 },
    /** Out of the water again. The shark makes off, for whoever looks back. */
    end() { if (!out.on) return; const {shark: s} = out.life; out.on = false; out.after = 6; Object.assign(s, {state: 'goes', until: 1e9, tx: s.x + sin(s.h) * 30, tz: s.z - cos(s.h) * 30}) },
    blow: (n, wide = .5, size) => { const p = stage.camera.position, e = stage.camera.matrixWorld.elements; if (made) blow(n, p.x - e[8] * .5, p.y - e[9] * .5 - .1, p.z - e[10] * .5, wide, size) },
    /** One frame. `me` is {x, y, z, h, v, up}. Gives back what is new: `rush`, or the name of somebody you have not met. */
    step(dt, me) {
      out.me = me; const {life} = out, news = {rush: life.step(dt, me) === 'rush', met: null}, {kinds, air} = made; made.ground.userData.follow(me.x, me.z); if (hypot(me.x - made.x, me.z - made.z) > 1.2) plant(made, me.x, me.z)
      const S = sin(me.h), C = -cos(me.h), sees = (x, y, z, far) => { const dx = x - me.x, dz = z - me.z, d = hypot(dx, y - me.y, dz); return d < far && (dx * S + dz * C) > d * .72 }
      for (const id in kinds) if (id !== 'snag') kinds[id].count = 0
      for (const s of life.shoals) { if (s.off) continue; for (const f of s.list) put(kinds[s.kind], f.x, f.y, f.z, f.size, PI - f.h, f.p, 0, f.beat, 0, f.s); if (!known.has(s.kind) && sees(s.x, s.y, s.z, MEETS[s.kind][2])) news.met = s.kind }
      for (const a of life.solo) { if (!a.on) continue; put(kinds[a.kind], a.x, a.y, a.z, a.size, PI - a.h, a.p, a.r, a.beat, a.gape, a.long); if (!known.has(a.kind) && sees(a.x, a.y, a.z, MEETS[a.kind][2] + (me.up ? 4 : 0)) && (!me.up || a.kind !== 'turtle' && a.y > -1)) news.met = a.kind }
      for (const id in kinds) if (id !== 'snag') send(kinds[id])
      let n = 0; for (const b of air.list) { b.v += (.16 + min(.22, b.r * 14) - b.v) * min(1, dt * 5); b.y += b.v * dt; b.x += sin(life.time * 5 + b.s) * .05 * dt; b.z += cos(life.time * 4.3 + b.s) * .05 * dt; if (b.y < -b.r) { air.iA.array.set([b.x, b.y, b.z, b.r], n * 4); air.list[n++] = b } } air.list.length = air.mesh.geometry.instanceCount = n; air.iA.needsUpdate = true; air.mesh.visible = n > 0
      return news
    },
    /** How near the shark is, for the ear: 0 to 1. */
    get dread() { const s = out.life?.shark; if (!out.on || !s?.on) return 0; const p = stage.camera.position; return smooth(13, 3.5, hypot(s.x - p.x, s.y - p.y, s.z - p.z)) * (s.state === 'comes' ? 1 : .45) },
    update(camera, dt) { if (!made) return; if (!out.on && out.after > 0) { out.after -= min(dt, .1); out.step(min(dt, .1), {...out.me, up: true}) } const show = (out.on || out.after > 0) && camera.position.y >= 0; for (const m of made.above) m.visible = show && m.geometry.instanceCount > 0 }
  }
  return out
}
