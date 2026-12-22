// One light model shared by every surface: a low sun, the sky seen through the canopy, and haze.
import * as THREE from 'three'
import {HALF, maps, seasonSun} from './world.js'

const v = (x, y, z) => new THREE.Vector3(x, y, z)
export const U = {
  sun: {value: seasonSun.clone()}, sunCol: {value: v(9.0, 6.4, 4.0)},
  zenith: {value: v(.17, .33, .66)}, horizon: {value: v(.72, .80, .86)}, glow: {value: v(1.5, .72, .30)},
  haze: {value: .0011}, mist: {value: .6}, sunMap: {value: 1}, reflecting: {value: 0}, exposure: {value: 1}, time: {value: 0}, clipY: {value: -99},
  tPlace: {value: null}, tLand: {value: null}, tSun: {value: null}, tCover: {value: null},
  tShadow: {value: null}, shadowM: {value: new THREE.Matrix4()}, shadowOn: {value: 0}, shadowTexel: {value: new THREE.Vector2()}
}
export function bindMaps() { U.tPlace.value = maps.place; U.tLand.value = maps.land; U.tSun.value = maps.sun; U.tCover.value = maps.cover }

export const COMMON = /* glsl */`
precision highp float; precision highp sampler2DShadow;
uniform vec3 sun,sunCol,zenith,horizon,glow; uniform float haze,mist,exposure,time,clipY,sunMap,reflecting;
uniform sampler2D tPlace,tLand,tSun,tCover; uniform sampler2DShadow tShadow; uniform mat4 shadowM; uniform float shadowOn; uniform vec2 shadowTexel;
#define HALF ${HALF.toFixed(1)}
float hash1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*vnoise(p);p=p*2.07+17.3;w*=.5;}return a;}
// Steps that may run downhill, which the built-in smoothstep does not promise.
float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
vec2 mapUV(vec3 p){return clamp((p.xz+HALF)/(2.*HALF),.001,.999);}
vec3 skyBase(vec3 d){
  float h=max(d.y,0.),mu=dot(d,sun);float az=dot(normalize(d.xz+1e-5),normalize(sun.xz));
  vec3 c=mix(horizon,zenith,1.-exp(-h*3.1));
  c+=glow*exp(-h*6.5)*pow(max(az*.5+.5,0.),4.)*.85;
  c+=vec3(.20,.09,.11)*exp(-h*7.)*smoothstep(.1,-1.,az);
  c+=sunCol*(.05*pow(max(mu,0.),22.)+.012*pow(max(mu,0.),4.));
  return c;
}
float skyVis(vec3 p){float g=texture(tLand,mapUV(p)).b,top=texture(tPlace,mapUV(p)).g*25.5;return mix(g,1.,smoothstep(.3,1.05,(p.y-.4)/max(top,2.5)));}
float farSun(vec3 p){
  vec3 s=texture(tSun,mapUV(p)).rgb;float top=texture(tPlace,mapUV(p)).g*25.5;
  float a=p.y<4.?mix(s.r,s.g,smoothstep(.8,4.,p.y)):mix(s.g,s.b,smoothstep(4.,8.,p.y));
  return mix(mix(.3,a,sunMap),1.,smoothstep(.72,1.02,p.y/max(top,3.)));
}
float sunlight(vec3 p,vec3 n){
  float base=farSun(p);
  if(shadowOn<.5)return base;
  vec4 c=shadowM*vec4(p+n*.05+sun*.05,1.);vec3 q=c.xyz*.5+.5;
  vec2 e=min(q.xy,1.-q.xy);float inside=smoothstep(0.,.06,min(e.x,e.y))*step(q.z,1.);
  if(inside<=0.)return base;
  float a=hash1(gl_FragCoord.xy)*6.283,s=0.;
  int taps=distance(p,cameraPosition)>15.?3:8;float k=1./float(taps);
  for(int i=0;i<taps;i++){float r=sqrt((float(i)+.5)*k)*3.2,t=float(i)*2.4+a;s+=texture(tShadow,vec3(q.xy+vec2(cos(t),sin(t))*r*shadowTexel,q.z-.0011));}
  return mix(base,s*k*(.30+.70*base),inside);
}
vec3 hazed(vec3 c,vec3 p){
  vec3 d=p-cameraPosition;float l=length(d);d/=max(l,.001);
  // A thin layer of morning mist sits on the water and the reed beds, and clears within the trees.
  float open=1.-.75*smoothstep(3.,9.,texture(tPlace,mapUV(p)).g*25.5);
  float low=exp(-max(p.y,0.)*.28)*mist*open;
  float f=1.-exp(-l*(haze+low*haze*1.9)*(l/(l+22.)));
  vec3 h=skyBase(normalize(vec3(d.x,max(d.y,.015),d.z)));
  return mix(c,h*mix(.30,.92,open),f);
}
vec3 shade(vec3 alb,vec3 n,vec3 p,float ao,float thru,float gloss){
  // Light under trees comes in from the side that is more open.
  vec2 uv=mapUV(p);float g0=texture(tLand,uv).b;vec2 grad=vec2(texture(tLand,uv+vec2(7./(2.*HALF),0.)).b-g0,texture(tLand,uv+vec2(0.,7./(2.*HALF))).b-g0);
  float side=clamp(1.+dot(n.xz,grad)*5.,.45,1.7);
  float sv=pow(mix(skyVis(p),1.,thru*.3),.72)*ao*side,s=sunlight(p,n),nl=max(dot(n,sun),0.);
  vec3 e=normalize(vec3(sun.x,0.,sun.z)),v=normalize(cameraPosition-p);
  vec3 sky=mix(horizon*.55,zenith*.9+horizon*.35,clamp(n.y*.5+.5,0.,1.))+glow*.5*pow(max(dot(n,e)*.6+.4,0.),2.);
  sky*=mix(vec3(1.10,1.02,.88),vec3(1.),sv*sv);
  vec3 bounce=vec3(.105,.088,.058)*(1.-n.y*.6)*(.35+.65*sv);
  vec3 c=alb*(sky*sv+bounce*ao)*1.05;
  c+=alb*sunCol*s*nl*.34;
  c+=alb*vec3(.92,1.2,.55)*sunCol*s*thru*(.065+.26*pow(max(dot(-v,sun),0.),5.));
  vec3 hv=normalize(v+sun);c+=sunCol*s*nl*gloss*pow(max(dot(n,hv),0.),mix(8.,60.,gloss))*.22;
  float fr=pow(1.-max(dot(n,v),0.),5.);c+=skyBase(reflect(-v,n))*fr*gloss*sv*.6;
  return c;
}
vec3 film(vec3 c){
  if(reflecting>.5)return c; // the reflection stays linear until the water draws it
  c*=exposure;
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.06);
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.34);
  return mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
}
`
export const OUT = /* glsl */`
  col=hazed(col,vP);
  outColor=vec4(film(col)+(hash1(gl_FragCoord.xy+fract(time)*61.)-.5)*.012,1.);
`
export function material({vertex, fragment, uniforms = {}, ...rest}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: {...U, ...uniforms},
    vertexShader: 'precision highp float;\nuniform mat4 modelMatrix,viewMatrix,projectionMatrix,modelViewMatrix;uniform vec3 cameraPosition;uniform float time;\nin vec3 position,normal;in vec2 uv;\n' + vertex,
    fragmentShader: 'precision highp float;\nuniform vec3 cameraPosition;uniform mat4 viewMatrix;out vec4 outColor;\n' + (COMMON + fragment).replaceAll('smoothstep(', 'ss('), ...rest
  })
}

// A low sun makes a wide, flat light box, so one map gives about 4 cm of detail around the runner.
const W = 84, H = 27, DEPTH = 300
export class Shadow {
  constructor(renderer, size = 2048) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, DEPTH)
    const w = size, h = Math.round(size * H / W / 64) * 64
    this.target = new THREE.WebGLRenderTarget(w, h, {depthBuffer: true, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter})
    const d = this.target.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType)
    d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter
    U.tShadow.value = d; U.shadowTexel.value.set(1 / w, 1 / h); this.at = new THREE.Vector3(1e6, 0, 0)
  }
  // Returns true when the box has moved and the map needs drawing again.
  aim(eye, yaw) {
    const c = new THREE.Vector3(eye.x + Math.sin(yaw) * 22, 7, eye.z - Math.cos(yaw) * 22)
    if (c.distanceTo(this.at) < 5) return false
    this.at.copy(c); this.cam.position.copy(c).addScaledVector(U.sun.value, DEPTH * .62); this.cam.up.set(0, 1, 0); this.cam.lookAt(c); this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix()
    U.shadowM.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)
    return true
  }
  // Whether a tree can throw a shadow into the box.
  reaches(x, z, r) { const s = U.sun.value, k = 1 / Math.hypot(s.x, s.z), dx = x - this.at.x, dz = z - this.at.z, up = (dx * s.x + dz * s.z) * k, side = (dx * -s.z + dz * s.x) * k; return Math.abs(side) < W / 2 + r && up > -44 && up < 42 ? Math.max(1, up) : 0 }
  draw() { const t = this.r.getRenderTarget(); this.r.setRenderTarget(this.target); this.r.clear(); this.r.render(this.scene, this.cam); this.r.setRenderTarget(t); U.shadowOn.value = 1 }
}
