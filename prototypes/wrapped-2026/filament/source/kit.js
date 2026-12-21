import * as T from '../../field/source/three.module.js'
import {tex,world} from '../../field/source/land.js'
import {mobile} from '../../field/source/quality.js'

// Coordinates in metres. Face the blue doors from the lane. The mezzanine
// is on the left and production is on the right. +Z points out of the unit.
export const pi=Math.PI, half=pi/2, V=T.Vector3
export const origin=new V(536.2,.298,-1262.9)
export const at=(x,y,z)=>new V(origin.x+z,origin.y+y,origin.z-x)
export const venue=new T.Group()
venue.position.copy(origin)
venue.rotation.y=half
venue.name='Unit 2, 9 Pearson Way'
world.add(venue)
let state=20261220
export function rand(a=0,b=1){
 state=(Math.imul(state,1664525)+1013904223)>>>0
 return a+(b-a)*state/4294967296
}
export function art(w,h,draw){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace
 t.anisotropy=mobile?2:8
 t.wrapS=t.wrapT=T.RepeatWrapping
 return t
}
export const dark=0x21242a,cream=0xe5e2d7,wood=0xbb8142
export const finish=options=>new T.MeshStandardMaterial({roughness:.78,...options})
export const light=new T.MeshBasicMaterial({color:new T.Color(6.1,5.5,4.52)})
const paint=finish({})
// Project the alternating bright door, dark shelving, windows and high bays
// onto curved surfaces. Only metal uses this local reflection environment.
const env=art(1024,512,(g,w,h)=>{
 const ramp=g.createLinearGradient(0,0,0,h)
 for(const [f,c] of [[0,'#686668'],[.35,'#bdbbb4'],[.52,'#353335'],[.54,'#8d8982'],[1,'#c7bfb1']])ramp.addColorStop(f,c)
 g.fillStyle=ramp;g.fillRect(0,0,w,h)
 for(let i=0;i<46;i++){
  g.fillStyle=['#eae7db','#a8a8a6','#292a30','#1c1d22','#89887c'][i%5]
  g.fillRect(rand(0,1024),rand(85,194),rand(1,60),rand(100,176))
 }
 for(let i=0;i<16;i++){
  g.fillStyle='#fdfcf6';g.fillRect(i*64,70,31,9);g.fillRect(i*64,138,3,153)
 }
 g.fillStyle='#fff';g.fillRect(703,110,82,196);g.fillRect(122,200,21,93)
})
env.mapping=T.EquirectangularReflectionMapping
export const steel=finish({envMap:env,envMapIntensity:.84,metalness:.965,roughness:.235})
export const chrome=finish({envMap:env,envMapIntensity:1.55,metalness:.98,roughness:.115})
export const foil=finish({envMap:env,envMapIntensity:.75,metalness:.72,roughness:.39,
 bumpMap:tex('ground_grey'),bumpScale:.28,side:T.DoubleSide})
export const asphalt=finish({map:tex('ground_grey'),normalMap:tex('ground_grey_n',true),normalScale:new T.Vector2(.4,.4)})
export const timber=finish({map:tex('weathered_planks'),normalMap:tex('weathered_planks_n',true),normalScale:new T.Vector2(.32,.32)})
timber.color.setScalar(3.9)
export const brick=finish({map:tex('brick_wall_09'),bumpMap:tex('brick_wall_09'),bumpScale:.032})
brick.color.setScalar(.72)
export function limewash(mat){
 mat.customProgramCacheKey=()=>'limewash'
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 masonry=texture2D(map,vMapUv).rgb;
   float bleaching=dot(masonry,vec3(.46,.4,.14));
   diffuseColor.rgb*=clamp(.63+bleaching*.74,.4,1.);
  `)
 }
}
export const worn=finish({map:tex('grey_plaster_02'),bumpMap:tex('grey_plaster_02'),bumpScale:.022})
worn.color.setScalar(2.87)
const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:art(128,128,g=>{
 const grad=g.createRadialGradient(64,64,15,64,64,64)
 grad.addColorStop(0,'#0f0d0bc6');grad.addColorStop(.55,'#100d0d80');grad.addColorStop(1,'#0b0a0900')
 g.fillStyle=grad;g.fillRect(0,0,128,128)
})})
const plane=new T.PlaneGeometry(),cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,mobile?14:24)
// Door rivets are only 16 mm across. Reserve the smooth sphere for larger fittings.
const rivet=new T.IcosahedronGeometry(1,0),leaf=new T.SphereGeometry(1,8,5)
const gem=new T.SphereGeometry(1,16,10),wire=new T.CylinderGeometry(1,1,1,7)
const ring=new T.TorusGeometry(1,.044,6,30)
const axis=new V(0,1,0),temp=new T.Object3D()
export function kit(name,parent=venue){
 const group=new T.Group(),sets=new Map()
 group.name=name
 parent.add(group)
 // Batch like parts by geometry and finish. A stack of crates or a few
 // hundred steel ribs costs one draw per material instead of one per rib.
 function add(shape,x,y,z,w,h,d,c,m=paint,rotation=null){
  const key=shape.id+'/'+m.id
  if(!sets.has(key))sets.set(key,{shape,m,parts:[]})
  temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.quaternion.identity()
  if(rotation?.isQuaternion)temp.quaternion.copy(rotation)
  else if(rotation)temp.rotation.set(...rotation)
  temp.updateMatrix()
  sets.get(key).parts.push([temp.matrix.clone(),new T.Color(c)])
 }
 const box=(x,y,z,w,h,d,c,m,rx=0,ry=0,rz=0)=>add(cube,x,y,z,w,h,d,c,m,[rx,ry,rz])
 const cyl=(x,y,z,r,h,c,m,rx=0,rz=0)=>add(tube,x,y,z,r,h,r,c,m,[rx,0,rz])
 const ball=(x,y,z,w,h,d,c,m)=>{
  const radius=Math.max(w,h,d)
  add(radius<.012?rivet:radius<.081?leaf:gem,x,y,z,w,h,d,c,m)
 }
 const hoop=(x,y,z,r,c,m,rx=0,ry=0)=>add(ring,x,y,z,r,r,r,c,m,[rx,ry,0])
 const shade=(x,z,w,d,y=.003)=>add(plane,x,y,z,w,d,1,0xffffff,shadow,[-half,0,0])
 function rod(a,b,r,c=dark,m){
  const p=new V(...a),dir=new V(...b).sub(p),len=dir.length()
  if(len<.0001)return
  p.addScaledVector(dir,.5)
  add(wire,p.x,p.y,p.z,r,len,r,c,m,new T.Quaternion().setFromUnitVectors(axis,dir.normalize()))
 }
 function sheet(x,y,z,w,h,c,m,rx=0,ry=0,u=1,v=1,rz=0){
  const geom=new T.PlaneGeometry(w,h)
  const uv=geom.attributes.uv
  for(let i=0;i<4;i++)uv.setXY(i,u*uv.getX(i),v*uv.getY(i))
  const obj=new T.Mesh(geom,m.clone())
  obj.material.color.multiply(new T.Color(c))
  obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz)
  obj.receiveShadow=true;group.add(obj)
  return obj
 }
 function sign(x,y,z,w,h,map,ry=0,rx=0,rz=0){
  return sheet(x,y,z,w,h,0xffffff,finish({map,emissiveMap:map,emissive:0x636363}),rx,ry,1,1,rz)
 }
 function done(){
  for(const {shape,m,parts} of sets.values()){
   const obj=new T.InstancedMesh(shape,m,parts.length)
   parts.forEach(([matrix,c],i)=>{obj.setMatrixAt(i,matrix);obj.setColorAt(i,c)})
   obj.receiveShadow=obj.castShadow=m!==shadow&&m!==light
   group.add(obj)
  }
  sets.clear()
  return group
 }
 return {box,cyl,rod,ball,hoop,sheet,sign,shade,add,done,group}
}
export function label(g,text,x,y,size,c='#1e2121',font='Display',max=1024,align='center'){
 g.font=size+'px '+font
 g.textAlign=align;g.fillStyle=c;g.fillText(text,x,y,max)
}
