// One light model shared by every surface: a low sun, the sky seen through the canopy, and haze.
import * as THREE from 'three'
import {BRIDGE, HALF, SIZE, maps, nature, random} from './world.js'

export const STRIPS = 8, TORCHES = 4
/** Metres from you where the near ground begins to give way to the far land, and where it has gone. The maps reach at least 216 m. */
export const NEAR = [186, 212]
const v = (x, y, z) => new THREE.Vector3(x, y, z)
export const U = {
  sun: {value: v(0, 1, 0)}, sunCol: {value: v(9.0, 6.4, 4.0)},
  zenith: {value: v(.17, .33, .66)}, horizon: {value: v(.72, .80, .86)}, glow: {value: v(1.5, .72, .30)},
  belt: {value: v(.20, .09, .11)}, bounce: {value: v(.105, .088, .058)}, cloud: {value: v(1.02, .93, .90)}, straw: {value: .35}, bare: {value: 0}, turf: {value: 0}, dry: {value: .3}, wetness: {value: 0},
  haze: {value: .0011}, mist: {value: .6}, sunMap: {value: 1}, reflecting: {value: 0}, exposure: {value: 1}, time: {value: 0}, clipY: {value: -99},
  tPlace: {value: null}, tLand: {value: null}, tSun: {value: null}, tCover: {value: null}, tKind: {value: null},
  tFar: {value: Object.assign(new THREE.DataTexture(new Uint8Array([0, 255, 255, 0]), 1, 1), {needsUpdate: true})}, farBox: {value: new THREE.Vector4(0, 0, 1, 1)}, // the whole lake, coarsely, and the box it covers: src/far.js makes it
  deck: {value: new THREE.Vector3(9e3, 8e3, 9e3)}, // both ends and the middle line of the timber bridge
  // Street lamps: a map of their light on the ground, a map of which way it comes from, and how bright the brightest spot is. See lamps.js.
  tLamp: {value: null}, tLampTo: {value: null}, lampOn: {value: 0},
  torch: {value: Array.from({length: TORCHES}, () => v(0, -99, 0))}, torchWay: {value: Array.from({length: TORCHES}, () => v(0, 0, 1))}, torchOn: {value: 0}, torchPower: {value: .5},
  // The sun does not move, so every shadow on the stretch is drawn once, in strips side by side across the light.
  tShadow: {value: null}, shadowOn: {value: 0}, shRight: {value: v(1, 0, 0)}, shUp: {value: v(0, 1, 0)}, shRow: {value: Array.from({length: STRIPS}, () => new THREE.Vector4())}, shBox: {value: new THREE.Vector4()}, shDepth: {value: new THREE.Vector4()},
  lampBox: {value: new THREE.Vector4(0, 0, 1, 1)}, // the square the lamp maps cover: its first corner and its width
  tNoise: {value: null}, pix: {value: .001} // width of one pixel, seen from one metre
}
/** The colours of the morning by how high the sun is, in degrees: sun, overhead, horizon, glow, the band opposite, light off the ground, cloud, and how far the eye opens. */
const MORNING = [
  [-3.2, [0, 0, 0], [.026, .056, .155], [.105, .120, .205], [.62, .20, .070], [.070, .034, .050], [.012, .012, .013], [.20, .135, .17], 2.7],
  [-1.2, [0, 0, 0], [.062, .122, .285], [.235, .255, .335], [1.20, .43, .135], [.17, .078, .088], [.030, .027, .025], [.56, .35, .33], 1.62],
  [.6, [3.4, 1.62, .66], [.115, .215, .43], [.47, .475, .515], [1.55, .62, .20], [.19, .085, .09], [.064, .053, .040], [.95, .68, .57], 1.16],
  [2.8, [7.2, 4.1, 1.9], [.155, .295, .60], [.67, .70, .74], [1.75, .74, .27], [.21, .09, .105], [.092, .076, .050], [1.05, .88, .80], 1.1],
  [6.14, [9.0, 6.4, 4.0], [.17, .33, .66], [.72, .80, .86], [1.5, .72, .30], [.20, .09, .11], [.105, .088, .058], [1.02, .93, .90], 1]
]
export let opened = 1
function morning(alt) {
  const j = Math.max(1, Math.min(MORNING.length - 1, MORNING.findIndex(m => m[0] >= alt) < 0 ? 9 : MORNING.findIndex(m => m[0] >= alt))), a = MORNING[j - 1], b = MORNING[j], t = Math.min(1, Math.max(0, (alt - a[0]) / (b[0] - a[0])))
  ;['sunCol', 'zenith', 'horizon', 'glow', 'belt', 'bounce', 'cloud'].forEach((k, i) => U[k].value.set(...a[i + 1].map((v, n) => v + (b[i + 1][n] - v) * t))); opened = (a[8] + (b[8] - a[8]) * t)
}
const compass = (az, alt, to) => { const k = Math.PI / 180; return to.set(Math.sin(az * k) * Math.cos(alt * k), Math.sin(alt * k), -Math.cos(az * k) * Math.cos(alt * k)) }
export function bindMaps() {
  for (const [k, t] of [['tPlace', 'place'], ['tLand', 'land'], ['tSun', 'sun'], ['tCover', 'cover'], ['tKind', 'kind']]) U[k].value = maps[t]
  U.deck.value.set(BRIDGE.x0, BRIDGE.x1, BRIDGE.z)
}
/** Where the sun stands `metres` round the lap, by the clock of 14 October 2026: compass bearing and height in degrees. */
const SUN = [[0, 100.83, -2.13], [400, 100.5, -0.89], [800, 100.17, -0.44], [1200, 99.84, -0.01], [1600, 99.52, 0.43], [2200, 99.03, 1.1], [3000, 98.38, 2.05], [4000, 97.57, 3.27], [5000, 96.76, 4.53], [6000, 95.96, 5.8], [7000, 95.16, 7.09], [8139, 94.25, 8.56]]
export let sunAt = {az: 95, alt: 6}
/** The light and the air, and how the country is, at some distance round the lap. Cheap enough for every frame. `when` moves the clock without moving you. */
export function mood(metres, when = metres) {
  const j = Math.max(1, SUN.findIndex(s => s[0] >= when) < 0 ? SUN.length - 1 : SUN.findIndex(s => s[0] >= when)), a = SUN[j - 1], b = SUN[j], t = Math.min(1, Math.max(0, (when - a[0]) / (b[0] - a[0]))); sunAt = {az: a[1] + (b[1] - a[1]) * t, alt: a[2] + (b[2] - a[2]) * t}
  compass(sunAt.az, sunAt.alt, U.sun.value); morning(sunAt.alt); const n = nature(metres)
  U.mist.value = n.mist ?? .6; U.haze.value = n.haze ?? .0011; U.straw.value = n.straw ?? .35; U.bare.value = n.bare ?? 0; U.turf.value = n.turf ?? 1; U.dry.value = n.dry ?? .21 + .32 * (n.gold ?? 0); U.wetness.value = n.puddles ?? 0
}

export const COMMON = /* glsl */`
precision highp float; precision highp sampler2DShadow;
uniform vec3 sun,sunCol,zenith,horizon,glow,belt,bounce,cloud; uniform float straw,bare,turf,dry,wetness,haze,mist,exposure,time,clipY,sunMap,reflecting;
uniform vec4 lampBox; uniform sampler2D tPlace,tLand,tSun,tCover,tNoise,tKind,tLamp,tLampTo; uniform vec3 deck,torch[${TORCHES}],torchWay[${TORCHES}]; uniform float lampOn,torchOn,torchPower; uniform sampler2DShadow tShadow; uniform float shadowOn,pix; uniform vec3 shRight,shUp; uniform vec4 shRow[${STRIPS}],shBox,shDepth;
#define HALF ${HALF.toFixed(1)}
#define CELLS ${SIZE}
float hash1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*vnoise(p);p=p*2.07+17.3;w*=.5;}return a;}
// Steps that may run downhill, which the built-in smoothstep does not promise.
float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
// Bulrush in spring: last year's stems, mauve-brown, with this year's green coming through. k runs from 0 to 1 over patches.
vec3 reedTone(float k){return mix(vec3(.078,.108,.036),vec3(.200,.180,.132),clamp(straw+(k-.5)*1.2,0.,1.));}
// A bed of reeds is a wall. With the sun low behind it only the tops are lit, and with the sun behind the viewer all of its face.
float standing(vec3 v,float t){return mix(1.,max(smoothstep(.55,1.05,t)*.8,smoothstep(-.25,.55,dot(normalize(v.xz),normalize(sun.xz)))),smoothstep(.35,.10,sun.y));}
// The glow round the rising sun is bright but small, so it colours the land less the lower the sun is.
float warm(){return mix(.17,.5,smoothstep(.0,.10,sun.y));}
// The maps show the ground round the viewer and repeat past that, so nothing may read them where beyond() is 1.
vec2 mapUV(vec3 p){return p.xz/(2.*HALF);}
ivec2 cellOf(vec2 p){return ivec2(floor(p))&(CELLS-1);} // for texelFetch
float beyond(vec3 p){return smoothstep(${NEAR[0]}.,${NEAR[1]}.,distance(p.xz,cameraPosition.xz));}
// Past those maps there is a coarse picture of the whole lake: R reeds, G how much sky shows from the ground and B how much sun reaches it between the trees, A how high the ground is.
uniform sampler2D tFar;uniform vec4 farBox;
vec4 farMap(vec2 p){vec2 u=(p-farBox.xy)/farBox.zw;return u.x<0.||u.y<0.||u.x>1.||u.y>1.?vec4(0.,1.,1.,0.):textureLod(tFar,u,0.);}
float farOpen(vec3 p){vec4 f=farMap(p.xz);return mix(mix(.34,1.,f.g),1.,smoothstep(2.,9.,p.y-f.a*25.5));}
float farLit(vec3 p){vec4 f=farMap(p.xz);return mix(mix(.12,1.,f.b),1.,smoothstep(2.,9.,p.y-f.a*25.5));}
vec3 skyBase(vec3 d){
  float h=max(d.y,0.),mu=dot(d,sun);float az=dot(normalize(d.xz+1e-5),normalize(sun.xz));
  vec3 c=mix(horizon,zenith,1.-exp(-h*3.1));
  c+=glow*exp(-h*6.5)*pow(max(az*.5+.5,0.),4.)*.85;
  // Opposite the sun a rose band stands over the blue shadow of the earth. It sinks as the sun comes up.
  float dawn=smoothstep(.02,-.012,sun.y),up=max(0.,-sun.y)*1.15,q=(h-.07*dawn-up)/.08,back=smoothstep(.1,-1.,az);
  c+=belt*exp(-q*q)*back;c*=1.-.26*dawn*back*smoothstep(up+.045,up*.3,h);
  c+=sunCol*(.05*pow(max(mu,0.),22.)+.012*pow(max(mu,0.),4.));
  return c;
}
float skyVis(vec3 p){float b=beyond(p),far=b>0.?farOpen(p):1.;if(b>=1.)return far;float g=texture(tLand,mapUV(p)).b,top=texture(tPlace,mapUV(p)).g*25.5,up=texture(tSun,mapUV(p)).a*16.;return mix(mix(g,1.,smoothstep(.3,1.05,(p.y-up-.4)/max(top,2.5))),far,b);}
float farSun(vec3 p){
  float b=beyond(p),far=b>0.?farLit(p):1.;if(b>=1.)return far;
  vec4 s=texture(tSun,mapUV(p));float top=texture(tPlace,mapUV(p)).g*25.5,y=p.y-s.a*16.; // alpha is the height of the ground, where it is not flat
  float a=y<4.?mix(s.r,s.g,smoothstep(.8,4.,y)):mix(s.g,s.b,smoothstep(4.,8.,y));
  return mix(mix(mix(.3,a,sunMap),1.,smoothstep(.72,1.02,y/max(top,3.))),far,b);
}
// One look at the shadow sheet. Each strip has its own height range, because the trail wanders toward and away from the sun.
float strip(vec3 p,out vec3 q){
  float x=(dot(p,shRight)-shBox.x)/shBox.y,i=clamp(floor(x),0.,float(${STRIPS-1}));vec4 r=shRow[int(i)];
  float u=x-i,w=(dot(p,shUp)-r.z)/r.w;q=vec3(r.x+shBox.z*(u*(1.-2.*shDepth.z)+shDepth.z),r.y+shBox.w*w,(shDepth.x-dot(p,sun))/shDepth.y);
  return step(0.,x)*step(x,float(${STRIPS}))*step(.004,w)*step(w,.996);
}
float sunlight(vec3 p,vec3 n){
  float base=farSun(p),far=1.-smoothstep(30.,40.,distance(p,cameraPosition));
  if(shadowOn<.5||far<=0.)return base;
  vec3 q;float inside=strip(p+n*.05+sun*.05,q);if(inside<.5)return base;
  vec2 t=vec2(shDepth.w,shDepth.w*2.)*1.9;float z=q.z-.0004,s=0.;
  s+=texture(tShadow,vec3(q.xy+vec2(1.,.12)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(.4,.95)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.62,.8)*t,z));
  s+=texture(tShadow,vec3(q.xy+vec2(-1.,-.15)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.4,-.95)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(.62,-.8)*t,z));
  return mix(base,s/6.*(.30+.70*base),far);
}
// The same for ground and bark, given the wide view of the sun worked out at the corners: four looks, and only up close.
float sunlight4(vec3 p,vec3 n,float base,float far){
  if(shadowOn<.5||far<=0.)return base;
  vec3 q;if(strip(p+n*.05+sun*.05,q)<.5)return base;
  vec2 t=vec2(shDepth.w,shDepth.w*2.)*1.6;float z=q.z-.0004,s=0.;
  s+=texture(tShadow,vec3(q.xy+vec2(.92,.38)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.38,.92)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.92,-.38)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(.38,-.92)*t,z));
  return mix(base,s*.25*(.30+.70*base),far);
}
// The same, for foliage, from a single look.
float sunlight1(vec3 p){
  float base=farSun(p),far=1.-smoothstep(30.,40.,distance(p,cameraPosition));if(shadowOn<.5||far<=0.)return base;
  vec3 q;if(strip(p+sun*.25,q)<.5)return base;return mix(base,texture(tShadow,vec3(q.xy,q.z-.0004))*(.30+.70*base),far);
}
// Grass stands up into a low sun that only grazes the ground, and lets some of it through.
vec3 throughGrass(vec3 v,float s){return vec3(.92,1.12,.62)*sunCol*s*.24*(.065+.26*pow(max(dot(-v,sun),0.),5.));}
vec4 hazeAt(vec3 p){
  vec3 d=p-cameraPosition;float l=length(d);d/=max(l,.001);
  // A thin layer of morning mist sits on the water and the reed beds, and clears within the trees.
  float b=beyond(p),open=b<1.?1.-.75*smoothstep(3.,9.,texture(tPlace,mapUV(p)).g*25.5):1.;if(b>0.)open=mix(open,mix(1.-.75*smoothstep(.75,.3,farMap(p.xz).g),1.,smoothstep(230.,650.,l)),b); // from far off you look mostly through the air between, not through that under the trees
  float low=exp(-max(p.y,0.)*.28)*mist*open;
  // The damp air of the morning lies over the lake. Past that the air is as clear as it is in spring, when you see some 35 km: the city, 7 km off, keeps half its contrast.
  float damp=170.*(1.-exp(-l/170.))*(l/(l+22.));float f=1.-exp(-damp*(haze+low*haze*3.2)-l*.00007);
  return vec4(skyBase(normalize(vec3(d.x,max(d.y,.015),d.z)))*mix(.30,.92,open),f);
}
vec3 hazed(vec3 c,vec3 p){vec4 h=hazeAt(p);return mix(c,h.rgb,h.a);}
// Light on a matt surface, before its own colour: sky through the canopy, light off the ground, sun, and sun through leaves.
vec3 lightOn(vec3 n,vec3 v,float sv,float ao,float s,float thru){
  float nl=max(dot(n,sun),0.);vec3 e=normalize(vec3(sun.x,0.,sun.z));
  vec3 sky=mix(horizon*.55,zenith*.9+horizon*.35,clamp(n.y*.5+.5,0.,1.))+glow*warm()*pow(max(dot(n,e)*.6+.4,0.),2.);
  sky*=mix(vec3(1.10,1.02,.88),vec3(1.),sv*sv);
  vec3 back=bounce*(1.-n.y*.6)*(.35+.65*sv);
  return (sky*sv+back*ao)*1.05+sunCol*s*nl*.34+vec3(.88,1.14,.56)*sunCol*s*thru*(.065+.26*pow(max(dot(-v,sun),0.),5.));
}
vec2 opening(vec3 p){float b=beyond(p);if(b>=1.)return vec2(0.);vec2 uv=mapUV(p);float g0=texture(tLand,uv).b;return vec2(texture(tLand,uv+vec2(7./(2.*HALF),0.)).b-g0,texture(tLand,uv+vec2(0.,7./(2.*HALF))).b-g0)*(1.-b);}
float openSide(vec3 p,vec3 n){float b=beyond(p);if(b>=1.)return 1.;vec2 uv=mapUV(p);return clamp(1.+(texture(tLand,uv+n.xz*(7./(2.*HALF))).b-texture(tLand,uv).b)*5.*(1.-b),.45,1.7);} // light under trees comes in from the side that is more open
float skyShare(vec3 p,vec3 n,float ao,float thru){return pow(mix(skyVis(p),1.,thru*.3),.72)*ao*openSide(p,n);}
// Lamps and head torches. thru is how much of the light goes round or through, for leaves.
vec3 lamps(vec3 p,vec3 n,float thru){
  vec3 c=vec3(0.);
  if(lampOn>0.){vec2 uv=(p.xz-lampBox.xy)/lampBox.zw;vec3 a=texture(tLamp,uv).rgb;vec4 to=texture(tLampTo,uv);c+=a*a*lampOn*step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.)*mix(max(dot(n,normalize(to.xyz*2.-1.)),0.)*1.15+.06,.7,thru)*smoothstep(to.a*24.+2.2,to.a*24.+.4,p.y);}
  if(torchOn>0.)for(int i=0;i<${TORCHES};i++){if(float(i)>=torchOn)break;vec3 q=torch[i]-p;float l=length(q);if(l>24.)continue;q/=l;
    c+=vec3(1.,.96,.88)*torchPower*(smoothstep(.86,.99,dot(-q,torchWay[i]))+.05)*mix(max(dot(n,q),0.)*1.6,.8,thru)*smoothstep(24.,4.,l)*3./(1.4+l*.55);}
  return c;
}
vec3 shade(vec3 alb,vec3 n,vec3 p,float ao,float thru,float gloss){
  vec3 v=normalize(cameraPosition-p);float sv=skyShare(p,n,ao,thru),s=sunlight(p,n);
  vec3 c=alb*(lightOn(n,v,sv,ao,s,thru)+lamps(p,n,thru*.5));
  vec3 hv=normalize(v+sun);c+=sunCol*s*max(dot(n,sun),0.)*gloss*pow(max(dot(n,hv),0.),mix(8.,60.,gloss))*.22;
  // Against a low sun every edge turned toward it is lined with light.
  float edge=1.-max(dot(n,v),0.);c+=alb*sunCol*s*edge*edge*edge*pow(max(dot(-v,sun),0.),3.)*.30;
  float fr=pow(clamp(1.-dot(n,v),0.,1.),5.);if(fr*gloss>.002)c+=skyBase(reflect(-v,n))*fr*gloss*sv*.6;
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
/** For large or crowded surfaces. Sky, haze and the wide view of the sun change slowly, so the corners carry them and each pixel does less. */
export const CORNER = /* glsl */`out float vSky,vBase;out vec2 vOpen;out vec4 vHaze;void corner(vec3 p){vSky=pow(skyVis(p),.72);vBase=farSun(p);vOpen=opening(p);vHaze=hazeAt(p);}`
const FAST = /* glsl */`
vec3 shadeFast(vec3 alb,vec3 n,vec3 p,float ao,float s,float gloss){
  vec3 v=normalize(cameraPosition-p);float sv=vSky*ao*clamp(1.+dot(n.xz,vOpen)*5.,.45,1.7);
  vec3 c=alb*(lightOn(n,v,sv,ao,s,0.)+lamps(p,n,0.)),hv=normalize(v+sun);c+=sunCol*s*max(dot(n,sun),0.)*gloss*pow(max(dot(n,hv),0.),mix(8.,60.,gloss))*.22;
  return mix(c,vHaze.rgb,vHaze.a);
}`
export const PIXEL = 'in float vSky,vBase;in vec2 vOpen;in vec4 vHaze;' + FAST
/** The same for a surface whose corners lie too far apart to carry anything: its pixels call `corner` themselves. */
export const PIXEL_ALONE = CORNER.replaceAll('out ', '') + FAST
/** For the near ground and the far land, where one gives way to the other. */
export const HAND_OVER = /* glsl */`// The near ground gives way to the far land speck by speck. The near ground leaves out the specks where this is above .5, and there the far land shows, which lies whole behind them.
float handOver(vec3 p){float b=beyond(p);return b<=0.?0.:b>=1.?1.:step(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),b);}`
export const FINISH = 'outColor=vec4(film(col)+(hash1(gl_FragCoord.xy)-.5)*.004,1.);'
export const OUT = /* glsl */`
  col=hazed(col,vP);
  outColor=vec4(film(col)+(hash1(gl_FragCoord.xy)-.5)*.004,1.);
`
/** `lit` gives the vertex program the light model too, for foliage that is lit by the corner instead of by the pixel. */
export function material({vertex, fragment, uniforms = {}, lit = false, ...rest}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: {...U, ...uniforms},
    vertexShader: 'precision highp float;\nuniform mat4 modelMatrix,viewMatrix,projectionMatrix,modelViewMatrix;uniform vec3 cameraPosition;' + (lit ? '' : 'uniform float time,pix;') + '\nin vec3 position,normal;in vec2 uv;\n' + (lit ? (COMMON + vertex).replaceAll('smoothstep(', 'ss(') : vertex),
    fragmentShader: 'precision highp float;\nuniform vec3 cameraPosition;uniform mat4 viewMatrix;out vec4 outColor;\n' + (COMMON + fragment).replaceAll('smoothstep(', 'ss('), ...rest
  })
}

// Value noise that repeats, with smaller copies for the distance so that it never sparkles. R and G have 16 cells across, B has 32, A is cloudy.
export function noiseTexture() {
  const N = 256, px = new Uint8Array(N * N * 4), lat = (n, seed) => { const R = random(seed), a = Float32Array.from({length: n * n}, R); return (x, y) => { const u = x * n, w = y * n, i = Math.floor(u), j = Math.floor(w), f = u - i, g = w - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g), at = (p, q) => a[(q % n) * n + p % n]; return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t } }
  const r = lat(16, 1), g = lat(16, 2), b = lat(32, 3), o = [8, 16, 32, 64].map((n, i) => lat(n, 10 + i))
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, k = (j * N + i) * 4; px[k] = r(x, y) * 255; px[k + 1] = g(x, y) * 255; px[k + 2] = b(x, y) * 255; px[k + 3] = (o[0](x, y) * .5 + o[1](x, y) * .25 + o[2](x, y) * .125 + o[3](x, y) * .0625) * 255 }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}

const COLS = 2, ROWS = STRIPS / COLS, PAD = .006
/** Shadows for a whole stretch, about 4 cm across the light. Nothing is redrawn while you run. */
export class Shadow {
  constructor(renderer, width = 4096) {
    this.r = renderer; this.scene = new THREE.Scene(); const w = width, h = Math.round(w * 5 / 32) * ROWS
    this.target = new THREE.WebGLRenderTarget(w, h, {depthBuffer: true, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false})
    const d = this.target.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; U.tShadow.value = d; const old = renderer.getRenderTarget(); renderer.setRenderTarget(this.target); renderer.clear(); renderer.setRenderTarget(old)
  }
  /** Lays the strips out for the points along one stretch and where the sun is there. A third number is how far a point stands above the usual ground. */
  fit(points) {
    U.shadowOn.value = 0; const w = this.target.width, s = U.sun.value, R = this.right = v(-s.z, 0, s.x).normalize(), Y = this.up = R.clone().cross(s).normalize(); if (Y.y < 0) { R.negate(); Y.negate() }
    const across = points.map(p => p[0] * R.x + p[1] * R.z), along = points.map(p => p[0] * Y.x + p[1] * Y.z + (p[2] ?? 0) * Y.y), REACH = 41
    this.x0 = Math.min(...across) - REACH; this.wide = (Math.max(...across) + REACH - this.x0) / STRIPS; const near = points.map(p => p[0] * s.x + p[1] * s.z); this.front = Math.max(...near) + 150; this.back = Math.min(...near) - 60
    this.low = []; let tall = 0
    for (let i = 0; i < STRIPS; i++) { const a = this.x0 + i * this.wide - REACH, b = a + this.wide + REACH * 2; let lo = 1e9, hi = -1e9; across.forEach((x, k) => { if (x > a && x < b) { lo = Math.min(lo, along[k]); hi = Math.max(hi, along[k]) } }); const m = REACH * Math.hypot(Y.x, Y.z); if (lo > hi) lo = hi = 0; this.low.push([lo - m - 1, hi + m + 13]); tall = Math.max(tall, hi - lo + 2 * m + 14) }
    this.tall = tall
    U.shRight.value.copy(R); U.shUp.value.copy(Y); U.shBox.value.set(this.x0, this.wide, 1 / COLS, 1 / ROWS); U.shDepth.value.set(this.front, this.front - this.back, PAD, 1 / w); U.shRow.value.forEach((r, i) => r.set((i % COLS) / COLS, Math.floor(i / COLS) / ROWS, this.low[i][0], tall))
  }
  /** Draws one strip. `fill` readies the trees that can throw a shadow into it. */
  draw(i, fill) {
    const {r, target: t} = this, s = U.sun.value, w = this.wide, m = w * PAD / (1 - 2 * PAD), x = this.x0 + i * w, c = this.cam ??= new THREE.OrthographicCamera(), [lo] = this.low[i]; fill(x - m, x + w + m)
    // The camera looks down the sunbeams, with the strip's own edges as its frame.
    c.left = x - m; c.right = x + w + m; c.bottom = lo; c.top = lo + this.tall; c.near = 0; c.far = this.front - this.back; c.position.copy(s).multiplyScalar(this.front); c.up.copy(this.up); c.lookAt(0, 0, 0)
    c.updateMatrixWorld(); const e = c.matrixWorld.elements, flip = e[0] * this.right.x + e[2] * this.right.z < 0; if (flip) { c.left = -(x + w + m); c.right = -(x - m) } c.updateProjectionMatrix(); if (flip) { const p = c.projectionMatrix.elements; p[0] *= -1; p[12] *= -1; c.projectionMatrixInverse.copy(c.projectionMatrix).invert() }
    const old = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; const W = t.width / COLS, H = t.height / ROWS; t.viewport.set((i % COLS) * W, Math.floor(i / COLS) * H, W, H); t.scissor.copy(t.viewport); t.scissorTest = true
    r.setRenderTarget(t); r.clear(); r.render(this.scene, c); r.setRenderTarget(old); r.autoClear = auto; U.shadowOn.value = 1
  }
  across(x, z) { return x * this.right.x + z * this.right.z }
}
