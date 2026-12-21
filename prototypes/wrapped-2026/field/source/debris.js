import {fine} from './quality.js'
import {rind} from './rind.js'
import * as T from './three.module.js'
import {V,world,offset,nearest,surface,place,mix,bridge} from './land.js'
import {local,fromPhoto} from './reference.js'
import {groundAt} from './banks.js'
import {occlude} from './shade.js'
import {rootSites} from './trees.js'
let seed=61844
const r=(a,b)=>mix(a,b,(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
const pi=Math.PI
function bed(x,z,lift=0){return new V(x,groundAt(x,z)+lift,z)}
export function debris(){
 const v=[],uv=[],colour=[],idx=[]
 // Carry a local ring around every kink. The outer bark on snapped limbs
 // alternates between pale, weathered ridges and narrow seams in the shade.
 function log(points,radii,pale=1){
  const count=points.length*3,curve=new T.CatmullRomCurve3(points)
  const frames=curve.computeFrenetFrames(count,false),line=curve.getSpacedPoints(count)
  const length=curve.getLength(),wrap=r(0,1),phase=r(0,pi)
  for(let i=0;i<=count;i++){
   const t=i/count,a=t*(radii.length-1),k=Math.min(radii.length-2,Math.floor(a))
   const width=mix(radii[k],radii[k+1],a-k),at=line[i]
   if(i%2===0)occlude(at.x,at.z,width*2.09+.18,.31)
   for(let j=0;j<=7;j++){
    const n=v.length/3,theta=j*pi*2/7
    const scale=width*(1+.135*Math.sin(3*theta+phase+t*3)+r(-.071,.071))
    const p=at.clone().addScaledVector(frames.normals[i],Math.cos(theta)*scale).addScaledVector(frames.binormals[i],Math.sin(theta)*scale)
    const h=groundAt(p.x,p.z)
    const tint=pale*r(.75,1.24)*Math.min(1.24,Math.max(.26,.38+1.12*(p.y-h)/width))
    colour.push(tint,tint*.91,tint*.78)
    v.push(p.x,p.y,p.z);uv.push(wrap+j/7*.74,t*length*.7)
    if(i&&j<7)idx.push(n-8,n-7,n,n,n-7,n+1)
   }
  }
 }
 function roots(p,count,size){
  occlude(p.x,p.z,size*1.06,.86)
  const y=groundAt(p.x,p.z)
  for(let i=0;i<count;i++){
   const a=i*2.399+r(-.35,.35),w=r(.064,.132)*size
   const dir=new V(Math.sin(a),0,Math.cos(a)),bend=new V(dir.z,0,-dir.x)
   const points=[]
   for(let j=0;j<=5;j++){
    const q=p.clone().addScaledVector(dir,size*(j*.215+.047)).addScaledVector(bend,r(-.066,.066))
    q.y=j?groundAt(q.x,q.z)+(j===1?w*.54:j===5?-.051:r(-.03,.035)):y+size*.46
    points.push(q)
   }
   log(points,[w*.39,w*1.18,w*.42,w*.06],r(.36,1.03))
  }
 }
 const lean=fromPhoto(70,630,1.79)
 roots(lean,5,.69)
 occlude(lean.x,lean.z,1.34,.87)
 roots(fromPhoto(746,587,3.83),6,1.26)
 roots(fromPhoto(598,581,4.55),5,.87)
 roots(fromPhoto(358,480,27),6,1.12)
 // Scatter broken limbs in the dry area behind the reeds and far bank.
 log([bed(-3,5,.05),bed(-4.3,5.54,.08),bed(-5.5,5.79,.22),bed(-7,4.85,.05),bed(-8.64,5,.025)],[.068,.17,.21,.135,.015],1.66)
 log([bed(-5.5,5.79,.19),bed(-5.6,5.31,.64),bed(-6.24,5.09,.81)],[.083,.054,.021],1.72)
 log([bed(-4.9,-5.5,.03),bed(-5.85,-5.41,.07),bed(-6.83,-4.8,.13),bed(-7.84,-5.21,.011)],[.04,.09,.16,.12],1.41)
 log([bed(3.4,-5.64,.06),bed(4.15,-5.35,.3),bed(4.39,-4.48,.36),bed(4.2,-3.86,.11)],[.04,.08,.05,.01],1.55)
 for(const [x,z,sz] of rootSites){
  if(r(0,1)<.53)roots(bed(x,z),4,sz*.94)
 }
 for(let i=0;i<129;i++){
  const s=r(1645,2179),d=r(3.1,12)*(i%4?1:-1)
  if(Math.abs(s-bridge)<12)continue
  const p=offset(s,d)
  if(groundAt(p.x,p.z)<-.48)continue
  const w=r(.032,.175),a=r(0,pi),l=r(.37,1.03),pts=[]
  for(let j=0;j<=4;j++){
   const x=p.x+l*Math.cos(a)*j+r(-.26,.26),z=p.z+l*Math.sin(a)*j+r(-.21,.21)
   if(Math.abs(nearest(x,z)[1])<1.85)break
   pts.push(bed(x,z,w*r(.18,.87)))
  }
  if(pts.length>2)log(pts,[w*.39,w,w*.15],r(.49,2.04))
 }
 roots(fromPhoto(-159,595,2.13),6,1.11)
 occlude(-4.92,-5.26,1.15,.74)
 for(let i=0;i<18;i++){
  const x=r(-7.67,-2.03),z=r(-8.42,-6.66),w=r(.012,.043)
  log([bed(x,z,.019),bed(x-.31,z-.09,.03),bed(x-.52,z+.13,.022),bed(x-.72,z+.12,.006)],[w*.4,w,w*.27],r(.38,1.02))
 }
 const g=new T.BufferGeometry()
 for(const [name,data,k] of [['position',v,3],['uv',uv,2],['color',colour,3]])g.setAttribute(name,new T.Float32BufferAttribute(data,k))
 g.setIndex(idx);g.computeVertexNormals()
 const wood=rind(.31);wood.side=T.DoubleSide;wood.vertexColors=true
 fine(place(g,wood,new V()))
 // Short retaining strips splay towards the trail. Only the worn edges show.
 const timber=surface('weathered_planks',0xc5bfb3,.7)
 timber.color.setRGB(2.7,2.89,2.88)
 for(const side of [-1,1]){
  const a=local(1.32*side,-.058,.064),b=local(2.53*side,-.097,-1.48)
  const length=a.distanceTo(b),g=new T.BoxGeometry(.045,.098,length)
  const attr=g.attributes.position,t=g.attributes.uv
  for(let i=0;i<attr.count;i++)t.setXY(i,.093+(attr.getX(i)+attr.getY(i))*.51,.08+attr.getZ(i)*.51)
  const curb=place(g,timber,a.clone().lerp(b,.5))
  curb.lookAt(b)
 }
}
