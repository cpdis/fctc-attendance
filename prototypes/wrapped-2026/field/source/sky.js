import {elevation} from './horizon.js'
import {bridge} from './centreline.js'
const station={value:.5/401},surveyWeight={value:1}
export function moveHorizon(s){
 station.value=(Math.min(s/20,400)+.5)/401
 // Retain the reference photo match at the western bridge.
 surveyWeight.value=Math.min(1,Math.max(0,(Math.abs(s-bridge)-90)/90))
}
import * as T from './three.module.js'
import {sunDir} from './daybreak.js'
import {world,tex,mix} from './land.js'
// Beyond the reach of the terrain, paint a narrow wraparound strip of
// treetops. Two staggered layers leave small gaps for dawn light. Only the
// far horizon uses this texture. The nearer shoreline moves with the camera.
function distantBank(){
 const c=document.createElement('canvas');c.width=4096;c.height=128
 const g=c.getContext('2d')
 let seed=1820
 const r=(a,b)=>mix(a,b,(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(let row=0;row<2;row++)for(let x=-32;x<4140;x+=r(4,9)){
  const w=r(6,19),base=22+row*4+5*Math.sin(.022*x+row)+4*Math.sin(.13*x)+5*Math.cos(.064*x-row)
  const h=(row===0?r(13,23):r(0,12))+base+(r(0,1)<.13?13:0)
  const l=row===0?r(47,61):r(27,40)
  g.fillStyle='hsl('+r(73,110)+',12%,'+l+'%)'
  g.fillRect(x-w*.19,128-h,w*.36,h)
  g.fillRect(x-w*.7,128-base,w*1.42,base)
  for(let j=0;j<28;j++){
   const dx=r(-w,w),y=128-h+dx*dx*.012+r(-5,7)
   g.beginPath();g.ellipse(x+dx,y,r(1.5,5.1),r(1.5,5.6),0,0,Math.PI*2);g.fill()
  }
 }
 const t=new T.CanvasTexture(c);t.wrapS=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace
 return t
}
// The panorama supplies overhead cloud colour only. Replace its unrelated
// terrestrial horizon with a distant treeline and a low haze over the lake.
export function atmosphere(){
 const overcast={value:0}
 const horizon=new T.DataTexture(Uint8Array.from(atob(elevation),c=>c.charCodeAt(0)),720,401,T.RGFormat)
 horizon.wrapS=T.RepeatWrapping
 horizon.magFilter=horizon.minFilter=T.LinearFilter
 horizon.needsUpdate=true
 const sky=new T.ShaderMaterial({
  uniforms:{station,surveyWeight,horizon:{value:horizon},panorama:{value:tex('dawn')},bank:{value:distantBank()},sun:{value:sunDir},grey:overcast},
  depthWrite:false,side:T.BackSide,
  vertexShader:`varying vec3 dir;
  void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);gl_Position.z=gl_Position.w;}`,
  fragmentShader:`
  uniform sampler2D panorama,bank,horizon;
  uniform float station,surveyWeight;
  uniform vec3 sun;
  uniform float grey;
  varying vec3 dir;
  float hash(float p){return fract(sin(p*125.78)*4121.37);}
  float noise(float p){return mix(hash(floor(p)),hash(floor(p)+1.),smoothstep(.0,1.,fract(p)));}
  void main(){
   vec3 ray=normalize(dir);
   float a=atan(ray.z,ray.x);
   float h=max(0.,ray.y);
   float u=.5+a/6.283;
   vec3 dome=texture2D(panorama,vec2(u,.5+asin(max(.42,h))*.174+.18)).rgb;
   vec3 light=normalize(sun);
   float alignment=max(0.,dot(light,ray));
   float east=pow(alignment,4.);
   vec3 glow=mix(vec3(.68,.77,.82),vec3(1.02,.81,.60),east);
   vec3 sky=mix(glow,vec3(.175,.43,.75),smoothstep(.015,.48,h));
   sky=mix(sky,dome,.36*smoothstep(.16,.34,h));
   sky+=vec3(1.,.68,.33)*(.355*pow(alignment,18.)+.75*pow(alignment,85.)+1.3*pow(alignment,462.)+21.*smoothstep(.99994,.999988,alignment));
   vec4 distant=texture2D(bank,vec2(u,h*8.7));
   float shoreLight=.88+.17*noise(a*113.)+.11*noise(a*34.);
   vec3 shore=(distant.rgb*.52+vec3(.061,.08,.067)+vec3(.11,.103,.039)*east)*shoreLight;
   float rush=.002+.006*noise(a*26.)+.004*noise(a*96.)+.0023*noise(a*811.);
   shore=mix(vec3(.157,.135,.064)*shoreLight*(1.+east),shore,smoothstep(rush-.001,rush+.001,h));
   // Resolve the bank through the morning mist below the sun.
   shore+=east*vec3(.15,.077,.02)*(1.-smoothstep(.0,.041,h));
   // The distant profile measures the highest observed canopy and roof
   // angle in each direction. The old texture now supplies only leaf detail.
   vec2 profile=texture2D(horizon,vec2(u,station)).rg*(255./1200.);
   float height=profile.x*(.967+.055*noise(a*367.)+.031*noise(a*962.));
   float bankMask=1.-smoothstep(height-.002,height+.002,h);
   float built=1.-smoothstep(profile.y-.0008,profile.y+.0008,h);
   vec3 brush=mix(vec3(.163,.202,.145),shore,.52)+east*vec3(.094,.052,.018);
   float clusters=noise(a*119.+h*27.)*.6+noise(a*438.+h*291.)*.4;
   brush*=.81+.29*clusters+.14*smoothstep(.02,.09,h);
   float pane=step(.54,fract(a*176.))*step(.51,fract(h*119.));
   vec3 roof=mix(vec3(.23,.235,.212),vec3(.46,.406,.322),noise(floor(a*29.)))*(.99-.18*pane);
   roof+=east*vec3(.14,.096,.032);
   float roofsFront=smoothstep(-.012,.014,profile.y-profile.x);
   vec3 skyline=mix(brush,roof,built*max(roofsFront,1.-bankMask));
   // Only the far bank occupies the sky. Nearer trees have actual parallax.
   float lowBank=(1.-smoothstep(.0,.012,h))*.83;
   vec3 surveyed=mix(sky,skyline,.72*max(lowBank,max(bankMask,built)));
   sky=mix(mix(sky,shore,distant.a),surveyed,surveyWeight);
   vec3 haze=mix(vec3(.31,.33,.23)+east*vec3(.25,.15,.024),vec3(.38,.45,.45),grey);
   sky=mix(sky,vec3(.27,.35,.4)+vec3(.21*(1.-h)+.08*dome.b),grey*.89);
   sky=mix(haze,sky,smoothstep(0.,.004,h));
   gl_FragColor=vec4(sky,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 })
 let envelope=new T.Mesh(new T.SphereGeometry(110,40,20),sky)
 envelope.frustumCulled=false;envelope.renderOrder=-1000;world.add(envelope)
 return overcast
}
