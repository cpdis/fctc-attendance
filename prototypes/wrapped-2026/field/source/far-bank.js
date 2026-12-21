import * as T from './three.module.js'
import {reserved} from './park-ground.js'
import {sample} from './habitat.js'
import {paved,built} from './streets.js'
import {channel} from './footprint.js'
import {mobile,light} from './quality.js'
import {world} from './land.js'

// A permanent canopy for views along straight trails and over open water.
// Its roots occupy the measured cells. Nothing is fetched, allocated or
// rotated towards the camera while walking. Two crossed leaf sprays and
// a lower skirt per crown are enough at this angular size.
export function farBank(leafMap){
 const patches=new Map()
 let seed=40672
 const r=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 for(let z=-1328;z<1328;z+=5)for(let x=-225;x<2020;x+=5){
  const h=sample(x,z)
  if(h<3.9||r()<.27||paved(x,z)||built(x,z)||channel(x,z)>.42)continue
  const a=x+r()*3-1.5,b=z+r()*3-1.5
  if(reserved(a,b,2.6)){r();continue}
  const key=Math.floor(a/105)+45*Math.floor(b/105)
  if(!patches.has(key))patches.set(key,{pos:[],uv:[],indices:[]})
  const {pos,uv,indices}=patches.get(key)
  const turn=r()*Math.PI
  for(let i=0;i<3;i++){
   const angle=turn+1.33*i,w=Math.min(7.8,1.7+.39*h)
   const dx=Math.cos(angle)*w,dz=Math.sin(angle)*w
   const y=i===2?-1.2:h*.19,t=h*(i===2?.78:1.14)
   const k=pos.length/3
   pos.push(a-dx,y,b-dz,a+dx,y,b+dz,a+dx,t,b+dz,a-dx,t,b-dz)
   uv.push(0,0,1,0,1,1,0,1)
   indices.push(k,k+1,k+2,k,k+2,k+3)
  }
 }
 const mat=new T.ShaderMaterial({
  uniforms:{map:{value:leafMap},nearBand:{value:light?66:mobile?90:121}},
  side:T.DoubleSide,depthWrite:false,transparent:true,forceSinglePass:true,
  vertexShader:`uniform float nearBand;
   varying vec2 st; varying float range;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    range=length(p.xyz);
    st=uv;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`uniform float nearBand; uniform sampler2D map;
   varying vec2 st; varying float range;
   void main(){
    float weight=smoothstep(nearBand,nearBand+45.,range)*(1.-smoothstep(236.,323.,range));
    if(weight<.003)discard;
    vec4 leaf=texture2D(map,st);
    vec3 tint=mix(leaf.rgb*.52+vec3(.04,.061,.039),vec3(.262,.29,.218),smoothstep(70.,288.,range));
    gl_FragColor=vec4(tint,min(1.,leaf.a*1.55)*.83*weight);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 for(const {pos,uv,indices} of patches.values()){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices)
  const mesh=new T.Mesh(g,mat)
  mesh.name='Far canopy'
  if(mobile)mesh.layers.set(1)
  world.add(mesh)
 }
}
