import {profile} from './streets.js'
import {terrain,ground} from './terrain.js'
import {start,end,point,offset,tangent,nearest,bridge,southBridge} from './centreline.js'
export {ground,start,end,point,offset,tangent,nearest,bridge,southBridge}
import {morningWater,sunDir} from './daybreak.js'
import {soil,daylight} from './soil.js'
import * as T from './three.module.js';

import {Water} from './Water.js';
export const V=T.Vector3,clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),mix=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,n){const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t)}
// Stable seeds for layout, water, canopy and construction keep fixed features
// in place when we simplify the vegetation for phones.
import {mobile,light,reflect} from './quality.js'
export {mobile}
let seed=24540;
export function seedLayer(value){seed=value}
export const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
export const R=(a,b)=>mix(a,b,random());
const sin=Math.sin,cos=Math.cos, PI=Math.PI;
export const world=new T.Scene();
export const first=6.5*end/29,second=7.5*end/29
export const material=(color,config={})=>new T.MeshStandardMaterial({color,roughness:.9,...config})
// Imported materials start loading before main runs. Hold the batch open
// across Safari's paint breaks so the first frame includes late textures.
const loading=new T.LoadingManager()
loading.itemStart('assembly')
let failed=false
loading.onError=()=>{failed=true}
const loader=new T.TextureLoader(loading),cache=new Map()
export function finishLoading(){
 return new Promise((resolve,reject)=>{
  loading.onLoad=()=>failed?reject(Error('Scene texture unavailable')):resolve()
  loading.itemEnd('assembly')
 })
}
export function tex(file,normal=false){
 if(cache.has(file))return cache.get(file)
 const t=loader.load(window.localMaps?.[file] || 'maps/'+file+'.jpg');t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
 if(!normal)t.colorSpace=T.SRGBColorSpace;cache.set(file,t);return t;
}
export function surface(file,color,scale=1){
 const normalMap=tex(file+'_n',true)
 return material(color,{map:tex(file),normalMap,normalScale:new T.Vector2(scale,scale)})
}
export function place(g,m,pos,parent=world,shadow=true){
 let obj=new T.Mesh(g,m);obj.position.copy(pos);obj.receiveShadow=true;obj.castShadow=shadow;parent.add(obj);return obj
}
let pathSurface
function path(from,to){
 const geo=new T.BufferGeometry(),pos=[],uv=[],idx=[],col=[]
 const width=[-2.7,-2.1,-1.68,-1.46,-1.28,-.9,-.3,.3,.9,1.28,1.46,1.68,2.1,2.7]
 const steps=Math.ceil((to-from)/.55)
 for(let i=0;i<=steps;i++){
  const s=mix(from,to,i/steps),near=1-smooth(9,16,Math.abs(s-bridge))
  for(let k=0;k<width.length;k++){
   const d=width[k],w=d*(1+.053*sin(s*.7)+.023*sin(s*1.7))*(1-near*.165),p=offset(s,w)
   const drift=(.004*sin(3*s+w)+R(-.004,.004))*(1-near)
   p.y+=-.024-.014*w*w+drift
   if(Math.abs(w)>1.7)p.y-=.16*smooth(1.7,2.65,Math.abs(w))
   pos.push(...p.toArray());uv.push(p.x,p.z)
   col.push(w,s-1853.25,profile(s)[0])
   const a=i*width.length+k,b=a+width.length;if(i<steps&&k<width.length-1)idx.push(a,a+1,b,b,a+1,b+1)
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals()
 const mat=pathSurface??=soil(tex,true)
 place(geo,mat,new V(),world,false)
}

export function buildLand(){
 const substrate=soil(tex,false)
 terrain((geo,mat)=>place(geo,mat,new V(),world,false),substrate)
 function section(a,b){
  for(let i=a;i<b;i+=95)path(i,Math.min(b,i+95))
 }
 section(-4,bridge-9.14)
 section(bridge+9.14,southBridge-6.63)
 section(southBridge+6.63,4527.6)
 section(4538.4,end+6)
 seedLayer(1108313662)
 const size=128,raw=new Uint8Array(size*size*4)
 for(let i=0;i<raw.length;i+=4){raw[i]=R(98,158);raw[i+1]=R(106,150);raw[i+2]=250;raw[i+3]=255}
 const ripples=new T.DataTexture(raw,size,size);ripples.wrapS=ripples.wrapT=T.RepeatWrapping;ripples.magFilter=T.LinearFilter;ripples.minFilter=T.LinearMipmapLinearFilter;ripples.generateMipmaps=true;ripples.needsUpdate=true
 const lake=new Water(new T.PlaneGeometry(3200,3200),{textureWidth:light?192:mobile?320:512,textureHeight:light?144:mobile?240:384,waterNormals:ripples,sunDirection:sunDir,sunColor:0xffe6bf,waterColor:0x263e35,distortionScale:.68,fog:true})
 morningWater(lake,daylight);reflect(lake)
 lake.rotation.x=-PI/2;lake.position.set(900,-.94,0);world.add(lake)
 return lake
}
