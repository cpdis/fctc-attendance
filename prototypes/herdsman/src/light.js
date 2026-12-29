// One light model shared by every surface: a low sun, the sky seen through the canopy, and haze.
import * as THREE from 'three'
import {BRIDGE, HALF, SHADOWS, SIZE, lay, maps, nature, random} from './world.js'

/** What lies behind everything that stands on it, and costs the most to paint, is painted last (renderOrder), so that only what still shows of it is worked out. */
export const LAST = 1.5, CUT_OUT = .5
/** Whatever is cut out hides nothing from the chip before it is painted, so all of it goes from near to far: runners, what stands round you (CUT_OUT to 1), the houses along the way, the near ground, and then
 *  what lies past it. The far land lies under everything, the near ground too, so it comes at the very end, just before the sky. */
export const RUNNERS = .4, HOUSES = 1.2, FAR_OFF = {crowns: 2.2, poles: 2.2, walls: 2.3, land: 2.5}
// The light that throws the shadows, looked at along its own beams: across it, up it, and toward the sun. It is the same all round the lake.
const RAD = Math.PI / 180, AZ = SHADOWS.az * RAD, ALT = SHADOWS.alt * RAD, SUNWARD = [Math.sin(AZ), -Math.cos(AZ)]
const TO_SUN = [SUNWARD[0] * Math.cos(ALT), Math.sin(ALT), SUNWARD[1] * Math.cos(ALT)], RIGHT = [SUNWARD[1], 0, -SUNWARD[0]], UP = [-Math.sin(ALT) * SUNWARD[0], Math.cos(ALT), -Math.sin(ALT) * SUNWARD[1]]
// The shadow sheet: columns WIDE metres across the light and TALL metres up it, SLOTS of them side by side. Heights above the lake run from TOP down DEEP metres.
const WIDE = 6.4, TALL = 32, SLOTS = 16, SPARE = 4, TOP = 44, DEEP = 52, EDGE = 4
/** Metres from you where the near ground begins to give way to the far land, and where it has gone. The maps reach at least 216 m. */
export const NEAR = [186, 212]
const v = (x, y, z) => new THREE.Vector3(x, y, z)
export const U = {
  sun: {value: v(0, 1, 0)}, sunCol: {value: v(9.0, 6.4, 4.0)},
  zenith: {value: v(.17, .33, .66)}, horizon: {value: v(.72, .80, .86)}, glow: {value: v(1.5, .72, .30)},
  belt: {value: v(.20, .09, .11)}, bounce: {value: v(.105, .088, .058)}, cloud: {value: v(1.02, .93, .90)}, straw: {value: .35}, bare: {value: 0}, turf: {value: 0}, dry: {value: .3}, wetness: {value: 0},
  haze: {value: .0011}, mist: {value: .6}, sunMap: {value: 1}, reflecting: {value: 0}, exposure: {value: 1}, time: {value: 0},
  tPlace: {value: null}, tLand: {value: null}, tSun: {value: null}, tCover: {value: null}, tKind: {value: null},
  tFar: {value: Object.assign(new THREE.DataTexture(new Uint8Array([0, 255, 255, 0]), 1, 1), {needsUpdate: true})}, farBox: {value: new THREE.Vector4(0, 0, 1, 1)}, // the whole lake, coarsely, and the box it covers: src/far.js makes it
  deck: {value: new THREE.Vector3(9e3, 8e3, 9e3)}, // both ends and the middle line of the timber bridge
  // Street lamps: a map of their light on the ground, a map of which way it comes from, and how bright the brightest spot is. See lamps.js.
  tLamp: {value: null}, tLampTo: {value: null}, lampOn: {value: 0},
  // Shadows near you: a sheet of columns, and for each slot which column stands in it, how high up the light it begins, and where it lies on the sheet. See Shadow.
  tShadow: {value: null}, shadowOn: {value: 0}, shCell: {value: Array.from({length: SLOTS}, () => new THREE.Vector4(1e6, 0, 0, 0))}, shSize: {value: new THREE.Vector4()},
  lampBox: {value: new THREE.Vector4(0, 0, 1, 1)}, // the square the lamp maps cover: its first corner and its width
  tNoise: {value: null}, pix: {value: .001}, // width of one pixel, seen from one metre
  sparse: {value: 1} // more than 1 where a phone needs help: plants far off stand as far apart as if they were that much farther away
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
const SUN = [[-2020, 102.2, -4.75], [0, 100.83, -2.13], [400, 100.5, -0.89], [800, 100.17, -0.44], [1200, 99.84, -0.01], [1600, 99.52, 0.43], [2200, 99.03, 1.1], [3000, 98.38, 2.05], [4000, 97.57, 3.27], [5000, 96.76, 4.53], [6000, 95.96, 5.8], [7000, 95.16, 7.09], [8139, 94.25, 8.56], [11600, 91.5, 13]]
export let sunAt = {az: 95, alt: 6}
/** The light and the air, and how the country is, at some distance round the lap. Cheap enough for every frame. `when` moves the clock without moving you. */
export function mood(metres, when = metres) {
  const j = Math.max(1, SUN.findIndex(s => s[0] >= when) < 0 ? SUN.length - 1 : SUN.findIndex(s => s[0] >= when)), a = SUN[j - 1], b = SUN[j], t = Math.min(1, Math.max(0, (when - a[0]) / (b[0] - a[0]))); sunAt = {az: a[1] + (b[1] - a[1]) * t, alt: a[2] + (b[2] - a[2]) * t}
  compass(sunAt.az, sunAt.alt, U.sun.value); morning(sunAt.alt); const n = nature(metres)
  U.mist.value = n.mist ?? .6; U.haze.value = n.haze ?? .0011; U.straw.value = n.straw ?? .35; U.bare.value = n.bare ?? 0; U.turf.value = n.turf ?? 1; U.dry.value = n.dry ?? .21 + .32 * (n.gold ?? 0); U.wetness.value = n.puddles ?? 0
}

const glsl = v => `vec3(${v.map(x => x.toFixed(9)).join()})`
export const COMMON = /* glsl */`
precision highp float; precision highp sampler2DShadow;
uniform vec3 sun,sunCol,zenith,horizon,glow,belt,bounce,cloud; uniform float straw,bare,turf,dry,wetness,haze,mist,exposure,time,sunMap,reflecting;
uniform vec4 lampBox; uniform sampler2D tPlace,tLand,tSun,tCover,tNoise,tKind,tLamp,tLampTo; uniform vec3 deck; uniform float lampOn; uniform sampler2DShadow tShadow; uniform float shadowOn,pix,sparse; uniform vec4 shCell[${SLOTS}],shSize;
const vec3 shSun=${glsl(TO_SUN)},shRight=${glsl(RIGHT)},shUp=${glsl(UP)};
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
// Finds a place on the shadow sheet, if it is on it. Along a sunbeam only the height changes, so the sheet keeps heights and not distances: that way
// a column is right for everything in its light, wherever you stand.
float strip(vec3 p,out vec3 q){
  float x=dot(p,shRight)*${1 / WIDE},c=floor(x);vec4 r=shCell[int(c)&${SLOTS - 1}];float w=(dot(p,shUp)-r.y)/${TALL.toFixed(1)};
  q=vec3(r.z+(x-c)*shSize.x,r.w+w*shSize.y,(${TOP.toFixed(1)}-.024-p.y)/${DEEP.toFixed(1)});return r.x==c&&w>.004&&w<.996?1.:0.;
}
float sunlight(vec3 p,vec3 n){
  float base=farSun(p),far=1.-smoothstep(30.,40.,distance(p,cameraPosition));
  if(shadowOn<.5||far<=0.)return base;
  vec3 q;if(strip(p+n*.05+shSun*.05,q)<.5)return base;
  vec2 t=shSize.zw*1.18;float z=q.z,s=0.;
  s+=texture(tShadow,vec3(q.xy+vec2(1.,.12)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(.4,.95)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.62,.8)*t,z));
  s+=texture(tShadow,vec3(q.xy+vec2(-1.,-.15)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.4,-.95)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(.62,-.8)*t,z));
  return mix(base,s/6.*(.30+.70*base),far);
}
// The same for ground and bark, given the wide view of the sun worked out at the corners: four looks, and only up close.
float sunlight4(vec3 p,vec3 n,float base,float far){
  if(shadowOn<.5||far<=0.)return base;
  vec3 q;if(strip(p+n*.05+shSun*.05,q)<.5)return base;
  vec2 t=shSize.zw;float z=q.z,s=0.;
  s+=texture(tShadow,vec3(q.xy+vec2(.92,.38)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.38,.92)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.92,-.38)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(.38,-.92)*t,z));
  return mix(base,s*.25*(.30+.70*base),far);
}
// The same for the ground, which throws no shadow itself and may be looked up almost where it lies. At your feet the looks stand closer together, so that a fence shows its pales.
float sunlightG(vec3 p,float base,float far,float l){
  if(shadowOn<.5||far<=0.)return base;
  vec3 q;if(strip(p+vec3(0.,.012,0.)+shSun*.05,q)<.5)return base;
  vec2 t=shSize.zw*mix(vec2(.55,.42),vec2(1.),smoothstep(5.,23.,l));float z=q.z,s=0.;
  s+=texture(tShadow,vec3(q.xy+vec2(.92,.38)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.38,.92)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(-.92,-.38)*t,z));s+=texture(tShadow,vec3(q.xy+vec2(.38,-.92)*t,z));
  return mix(base,s*.25*(.30+.70*base),far);
}
// The same, for foliage, from a single look.
float sunlight1(vec3 p){
  float base=farSun(p),far=1.-smoothstep(30.,40.,distance(p,cameraPosition));if(shadowOn<.5||far<=0.)return base;
  vec3 q;if(strip(p+shSun*.25,q)<.5)return base;return mix(base,texture(tShadow,q)*(.30+.70*base),far);
}
// Grass stands up into a low sun that only grazes the ground, and lets some of it through.
vec3 throughGrass(vec3 v,float s){return vec3(.92,1.12,.62)*sunCol*s*.24*(.065+.26*pow(max(dot(-v,sun),0.),5.));}
vec4 hazeAt(vec3 p){
  vec3 d=p-cameraPosition;float l=length(d);d/=max(l,.001);
  // A thin layer of morning mist sits on the water and the reed beds, and clears within the trees.
  float b=beyond(p);vec2 at=b<1.?texture(tPlace,mapUV(p)).gb*25.5:vec2(0.,12.75);float open=b<1.?1.-.75*smoothstep(3.,9.,at.x):1.;if(b>0.)open=mix(open,mix(1.-.75*smoothstep(.75,.3,farMap(p.xz).g),1.,smoothstep(230.,650.,l)),b); // from far off you look mostly through the air between, not through that under the trees
  // It thins out over dry land, a few metres from the water.
  float low=exp(-max(p.y,0.)*.28)*mist*open*(b<1.?mix(1.,.45,smoothstep(0.,10.,at.y-12.75)*(1.-b)*smoothstep(185.,100.,l)):1.);
  // The damp air of the morning lies over the lake. Past that the air is as clear as it is in spring, when you see some 35 km: the city, 7 km off, keeps half its contrast.
  float damp=170.*(1.-exp(-l/170.))*(l/(l+22.));float f=1.-exp(-damp*(haze+low*haze*3.2)-l*.00007);
  return vec4(skyBase(normalize(vec3(d.x,max(d.y,.015),d.z)))*mix(.30,.92,open),f);
}
vec3 hazed(vec3 c,vec3 p){vec4 h=hazeAt(p);return mix(c,h.rgb,h.a);}
// The bush here is olive and grey-green. Blue sky on green leaves would come out emerald, which nobody sees who has stood under gum trees: the eye takes the blue off again.
vec3 olive(vec3 c,float k){return mix(c,dot(c,vec3(.30,.55,.15))*vec3(1.06,1.03,.72),k);}
// Light on a matt surface, before its own colour: sky through the canopy, light off the ground, sun, and sun through leaves.
vec3 lightOn(vec3 n,vec3 v,float sv,float ao,float s,float thru){
  float nl=max(dot(n,sun),0.);vec3 e=normalize(vec3(sun.x,0.,sun.z));
  vec3 sky=mix(horizon*.55,zenith*.9+horizon*.35,clamp(n.y*.5+.5,0.,1.))+glow*warm()*pow(max(dot(n,e)*.6+.4,0.),2.);
  sky*=mix(vec3(1.10,1.02,.88),vec3(1.),sv*sv);
  vec3 back=bounce*(1.-n.y*.6)*(.35+.65*sv);
  return (sky*sv+back*ao)*1.05+sunCol*s*nl*.34+vec3(.88,1.14,.56)*mix(vec3(dot(sunCol,vec3(.3,.55,.15))),sunCol,.5)*s*thru*(.065+.26*pow(max(dot(-v,sun),0.),5.));
}
vec2 opening(vec3 p){float b=beyond(p);if(b>=1.)return vec2(0.);vec2 uv=mapUV(p);float g0=texture(tLand,uv).b;return vec2(texture(tLand,uv+vec2(7./(2.*HALF),0.)).b-g0,texture(tLand,uv+vec2(0.,7./(2.*HALF))).b-g0)*(1.-b);}
float openSide(vec3 p,vec3 n){float b=beyond(p);if(b>=1.)return 1.;vec2 uv=mapUV(p);return clamp(1.+(texture(tLand,uv+n.xz*(7./(2.*HALF))).b-texture(tLand,uv).b)*5.*(1.-b),.45,1.7);} // light under trees comes in from the side that is more open
float skyShare(vec3 p,vec3 n,float ao,float thru){return pow(mix(skyVis(p),1.,thru*.3),.72)*ao*openSide(p,n);}
// Lamps. thru is how much of the light goes round or through, for leaves.
vec3 lamps(vec3 p,vec3 n,float thru){
  if(lampOn<=0.)return vec3(0.);vec2 uv=(p.xz-lampBox.xy)/lampBox.zw;vec3 a=texture(tLamp,uv).rgb;vec4 to=texture(tLampTo,uv);return a*a*lampOn*step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.)*mix(max(dot(n,normalize(to.xyz*2.-1.)),0.)*1.15+.06,.7,thru)*smoothstep(to.a*24.+2.2,to.a*24.+.4,p.y);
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
/** How much more of the light on open ground is the sun's own once it is up: blades and grit stand up into it, and the sky has less to say there. Sky, then sun. */
export const LOW_SUN = /* glsl */`vec2 lowSun(){float k=smoothstep(.005,.095,sun.y);return mix(vec2(1.),vec2(.85,1.4),k);}`
/** For the near ground and the far land, where one gives way to the other. */
export const HAND_OVER = /* glsl */`// The near ground gives way to the far land speck by speck. The near ground leaves out the specks where this is above .5, and there the far land shows, which lies whole behind them.
float handOver(vec3 p){float b=beyond(p);return b<=0.?0.:b>=1.?1.:step(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),b);}`
export const FINISH = 'outColor=vec4(film(col)+(hash1(gl_FragCoord.xy)-.5)*.004,1.);'
export const OUT = /* glsl */`
  col=hazed(col,vP);
  outColor=vec4(film(col)+(hash1(gl_FragCoord.xy)-.5)*.004,1.);
`
// Where the side of a post that you see meets the side that you don't, both are equally far, and the edge would be now one, now the other. So whatever
// faces away goes back by a hair, a few millimetres at twenty metres.
const PLACED = 'gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));', turned = v => /out vec3 [^;]*\bvN\b/.test(v) ? v.replaceAll(PLACED, PLACED + 'if(dot(vN,cameraPosition-vP)<0.)gl_Position.z+=gl_Position.w*1e-6;') : v
/** `lit` gives the vertex program the light model too, for foliage that is lit by the corner instead of by the pixel. */
export function material({vertex, fragment, uniforms = {}, lit = false, ...rest}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: {...U, ...uniforms},
    vertexShader: 'precision highp float;\nuniform mat4 modelMatrix,viewMatrix,projectionMatrix,modelViewMatrix;uniform vec3 cameraPosition;' + (lit ? '' : 'uniform float time,pix;') + '\nin vec3 position,normal;in vec2 uv;\n' + (lit ? (COMMON + turned(vertex)).replaceAll('smoothstep(', 'ss(') : turned(vertex)),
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

const PER_ROW = 10, REACH = 41, SLACK = 45 // cells side by side on the sheet, metres round you that have real shadows, and how far you may go toward or from the sun before a column is drawn again
/**
 * Shadows for some 40 m round you, about 3 cm fine across the light. They lie on a sheet of columns that stand side by side across the light. A column is
 * drawn once, when it comes near, and stays as it is until you have left it behind. All of them share one grid, fixed to the world, so nothing shows where two
 * meet, and one that is drawn anew comes out the same. A new one is always drawn on a spare part of the sheet and then takes its place at once.
 *
 * TO THROW A SHADOW: add a THREE.Mesh to `stage.shade`, built in world metres (or moved there by its matrix), with a material that writes nothing of note, such
 * as flatDepth() or depthMaterial(). Everything there must stand still. Give every piece of up to some 30 m a mesh of its own, with a true `geometry.boundingSphere`
 * (three.js works it out for a plain mesh; for instances set it by hand), for a column draws every mesh whose sphere it touches.
 */
export class Shadow {
  constructor(renderer, width = 4096) {
    this.r = renderer; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; const fine = width > 2048, w = this.w = fine ? 208 : 112, h = this.h = fine ? 800 : 512, W = PER_ROW * (w + EDGE * 2), H = (SLOTS + SPARE) / PER_ROW * h
    this.target = new THREE.WebGLRenderTarget(W, H, {depthBuffer: true, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false})
    const d = this.target.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; U.tShadow.value = d; const old = renderer.getRenderTarget(); renderer.setRenderTarget(this.target); renderer.clear(); renderer.setRenderTarget(old)
    // The last two numbers are how far apart the looks at the sheet are: 5.8 and 9 cm.
    U.shSize.value.set(w / W, h / H, .058 / WIDE * w / W, .09 / TALL * h / H)
    this.slots = Array.from({length: SLOTS}, () => ({c: 1e6, base: 0, from: 0, cell: -1, x: 1e6, z: 1e6, stale: false})); this.free = Array.from({length: SLOTS + SPARE}, (_, i) => i); this.casters = []; this.x = this.z = 1e6; this.known = new WeakSet(); this.drawn = 0
    const c = this.cam = new THREE.Camera(); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false
  }
  /** Works out how much of a column can be seen from a place: from `lo` to `hi` metres up the light. */
  span(c, x, z) {
    const u0 = across(x, z), mid = (c + .5) * WIDE, off = Math.max(0, Math.abs(mid - u0) - WIDE / 2), half = Math.max(6, Math.sqrt(Math.max(0, REACH * REACH - off * off))), n = Math.ceil(half / 8), a = x + RIGHT[0] * (mid - u0), b = z + RIGHT[2] * (mid - u0); let lo = 1e9, hi = -1e9
    for (let i = -n; i <= n; i++) { const t = i / n * half, px = a + SUNWARD[0] * t, pz = b + SUNWARD[1] * t, w = px * UP[0] + lay(px, pz) * UP[1] + pz * UP[2]; if (w < lo) lo = w; if (w > hi) hi = w }
    this.lo = lo - 1.2; this.hi = Math.min(hi + 13, lo + TALL - 7) // on a steep hill the highest crowns do without
  }
  fits(s, c, x, z) { if (s.c !== c) return false; this.span(c, x, z); return this.lo >= s.base + .15 && this.hi <= s.base + TALL - .15 && toward(x, z) - REACH >= s.from }
  /** Call it every frame. It draws one column at the most, the one that is wanted soonest. `all` draws whatever is missing. */
  follow(x, z, vx = 0, vz = 0, all = false) {
    if (sunAt.alt < -1.7 && !all) { U.shadowOn.value = 0; this.x = x; this.z = z; this.stale = true; return } // no sunlight before -1.2 degrees, and by then the sheet is full
    const still = U.shadowOn.value && !this.stale && Math.hypot(x - this.x, z - this.z) < .4; if (still && !all) return
    if (Math.hypot(x - this.x, z - this.z) > 30) all = true; this.x = x; this.z = z; this.stale = false
    const fast = Math.hypot(vx, vz), lead = fast ? Math.min(14, fast * .7) / fast : 0, ax = x + vx * lead, az = z + vz * lead, u = across(x, z), first = Math.floor((u - REACH) / WIDE), last = Math.floor((u + REACH) / WIDE), ahead = across(ax, az) - u, later = s => Math.abs(x - s.x) + Math.abs(z - s.z) > 4
    for (;;) {
      let best = -1, score = 1e9, missing = false
      for (let i = -1; i <= SLOTS - 2; i++) {
        const c = first + i, s = this.slots[c & SLOTS - 1], in_ = c >= first && c <= last, off = Math.abs((c + .5) * WIDE - u); let v
        if (in_ && !this.fits(s, c, x, z)) { v = off; missing = true } else if (in_ && later(s) && !this.fits(s, c, ax, az)) v = 100 + off; else if (!in_ && ((c - first) * ahead > 0 || !fast) && (s.c !== c || later(s)) && !this.fits(s, c, ax, az)) v = 200 + off; else if (s.stale) v = 300 + off; else continue
        if (v < score) { score = v; best = c }
      }
      if (!missing) U.shadowOn.value = 1; if (best < -1e5 || score === 1e9) return
      this.draw(best, x, z, ax, az); if (!all) { this.stale = true; return }
    }
  }
  /** Draws a column anew, on a spare part of the sheet, high enough up the light to do for where you are and where you are going. */
  draw(c, x, z, ax, az) {
    this.span(c, x, z); const {lo, hi} = this; this.span(c, ax, az); const want = (Math.min(lo, this.lo) + Math.max(hi, this.hi) - TALL) / 2
    const {r, target: t, cam, w, h} = this, e = TALL / h, base = Math.round(Math.min(lo - .4, Math.max(hi - TALL + .4, want)) / e) * e, from = Math.min(toward(x, z), toward(ax, az)) - REACH - SLACK, cell = this.free.shift(), g = WIDE * EDGE / w, W = WIDE + g * 2
    const X = cell % PER_ROW * (w + EDGE * 2), Y = Math.floor(cell / PER_ROW) * h, l = c * WIDE - g, m = cam.projectionMatrix
    // From metres in the world straight to the sheet: across the light, up the light, and height above the lake for depth.
    m.set(RIGHT[0] * 2 / W, 0, RIGHT[2] * 2 / W, -2 * l / W - 1, UP[0] * 2 / TALL, UP[1] * 2 / TALL, UP[2] * 2 / TALL, -2 * base / TALL - 1, 0, -2 / DEEP, 0, 2 * TOP / DEEP - 1, 0, 0, 0, 1); cam.projectionMatrixInverse.copy(m).invert()
    for (const f of this.casters) f.cast(l, l + W, base, base + TALL, from); this.tidy()
    const old = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; t.viewport.set(X, Y, w + EDGE * 2, h); t.scissor.copy(t.viewport); t.scissorTest = true; r.setRenderTarget(t); r.clear(); r.render(this.scene, cam); r.setRenderTarget(old); r.autoClear = auto
    const s = this.slots[c & SLOTS - 1]; if (s.cell >= 0) this.free.push(s.cell); s.c = c; s.base = base; s.from = from; s.cell = cell; s.stale = false; s.x = x; s.z = z; this.drawn++
    U.shCell.value[c & SLOTS - 1].set(c, base, (X + EDGE) / t.width, Y / t.height)
  }
  /** Meshes that came without a bounding sphere get one, so that none is drawn where it cannot be. */
  tidy() { for (const g of this.scene.children) if (!this.known.has(g)) { this.known.add(g); g.traverse(o => { if (!o.isMesh || o.userData.roams) return; if (o.geometry.isInstancedBufferGeometry && !o.geometry.boundingSphere) { if (o.geometry.attributes.iA) around(o.geometry); else { console.warn('A caster without a boundingSphere is drawn into every column.'); return } } o.frustumCulled = true }) } }
  /** Has all shadows round a place ready at once. */
  bring(x, z) { for (const s of this.slots) s.stale = true; this.x = this.z = 1e6; this.follow(x, z, 0, 0, true) }
}
/** Metres across the light, and metres toward the sun over the ground. */
export const across = (x, z) => x * RIGHT[0] + z * RIGHT[2], toward = (x, z) => x * SUNWARD[0] + z * SUNWARD[1], upLight = (x, y, z) => x * UP[0] + y * UP[1] + z * UP[2]
/** The sphere round all instances of a batch: `iA` has where they stand, the first number of `iB` how large they are. */
export function around(g) {
  const p = g.attributes.position.array, a = g.attributes.iA.array, b = g.attributes.iB?.array, n = Math.min(g.instanceCount, a.length / 4), k = g.attributes.iB?.itemSize ?? 3; let r = 0; for (let i = 0; i < p.length; i += 3) r = Math.max(r, Math.hypot(p[i], p[i + 1], p[i + 2])); r *= 1.15
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { const q = r * (b ? b[i * k] : 1); for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], a[i * 4 + j] - q); hi[j] = Math.max(hi[j], a[i * 4 + j] + q) } }
  g.boundingSphere = new THREE.Sphere(v(...lo).add(v(...hi)).multiplyScalar(.5), n ? v(...hi).sub(v(...lo)).length() / 2 : 0); return g
}
