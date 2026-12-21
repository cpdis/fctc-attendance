import * as T from './three.module.js'
import {world,ground,nearest} from './land.js'

const finishMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.79})
const V=T.Vector3,up=new V(0,1,0),timber=0x715442
export function batch(x,z,name,angle=0,level){
 const geometries=[]
 const base=level??ground(...nearest(x,z),x,z)
 function add(g,position,colour,q){
  if(q)g.applyQuaternion(q)
  g.translate(...position)
  geometries.push([g,new T.Color(colour)])
 }
 function limb(a,b,r,t,c=timber){
  const d=new V(...b).sub(new V(...a))
  const mid=new V(...a).addScaledVector(d,.5)
  add(new T.CylinderGeometry(t,r,d.length(),7),mid.toArray(),c,new T.Quaternion().setFromUnitVectors(up,d.normalize()))
 }
 function box(x,y,z,w,h,d,c,a=0,yaw=0){add(new T.BoxGeometry(w,h,d).rotateZ(a).rotateY(yaw),[x,y,z],c)}
 function ball(x,y,z,w,h,d,c){add(new T.SphereGeometry(1,10,7).scale(w,h,d),[x,y,z],c)}
 function finish(){
  if(!geometries.length)return
  const g=new T.BufferGeometry(),pos=[],rgb=[],normals=[],idx=[]
  for(const [shape,c] of geometries){
   const n=pos.length/3
   for(const k of shape.index.array)idx.push(k+n)
   const {normal,position}=shape.attributes
   pos.push(...position.array);normals.push(...normal.array)
   for(let j=0;j<position.count;j++)rgb.push(c.r,c.g,c.b)
   shape.dispose()
  }
  for(const [key,a] of [['position',pos],['normal',normals],['color',rgb]])g.setAttribute(key,new T.Float32BufferAttribute(a,3))
  g.setIndex(idx)
  const m=new T.Mesh(g,finishMaterial)
  m.position.set(x,base,z);m.rotation.y=angle;m.castShadow=true;m.receiveShadow=true;m.name=name;world.add(m);return m
 }
 return {finish,limb,box,ball}
}
