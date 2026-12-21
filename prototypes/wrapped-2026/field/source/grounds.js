import * as T from './three.module.js'
import {nearest} from './centreline.js'
import {ground} from './terrain.js'
import {built,paved} from './streets.js'

// One small two-channel texture grades contact shadows and paving into the
// terrain. It avoids floating decals on sloped verges and between the houses.
const size=1536,mask=new Uint8Array(size*size*2)
const cells=new Map()
export const gardens=new T.DataTexture(mask,size,size,T.RGFormat)
gardens.minFilter=gardens.magFilter=T.LinearFilter
gardens.needsUpdate=true
export const plants=[]
function stroke(a,b,radius,channel,solid){
 const x=(a[0]+400)/2,z=(a[2]+1536)/2,u=(b[0]+400)/2,v=(b[2]+1536)/2
 const r=radius/2,dx=u-x,dz=v-z,limit=dx*dx+dz*dz||1
 for(let j=Math.floor(Math.min(z,v)-r);j<=Math.ceil(Math.max(z,v)+r);j++){
  for(let i=Math.floor(Math.min(x,u)-r);i<=Math.ceil(Math.max(x,u)+r);i++){
   const t=Math.max(0,Math.min(1,((i-x)*dx+(j-z)*dz)/limit))
   const distance=Math.hypot(i-x-dx*t,j-z-dz*t)
   if(i<0||i>=size||j<0||j>=size)continue
   const k=(i+j*size)*2+channel
   const value=Math.max(0,1-distance/r)
   mask[k]=Math.max(mask[k],Math.round(255*(solid?Math.min(1,value*3):value)))
  }
 }
}
export function shade(a,b,r=4.4){stroke(a,b,r,0,false)}
export function paving(a,b,r=2){stroke(a,b,r,1,true)}
// Garden-scale specimens are separate from the mapped wild canopy. Do
// not place one on a road, inside a footprint or over the running line.
export function plant(p,size,seed,tree){
 const [x,,z]=p,key=Math.floor(x/3)+Math.floor(z/3)*2000
 if(tree&&cells.has(key)||paved(x,z)||built(x,z))return
 const [s,d]=nearest(x,z)
 if(Math.abs(d)<(tree?7:3.3)||Math.abs(s-1862)<210)return
 const y=ground(s,d,x,z)
 if(y<-.65)return
 if(tree)cells.set(key,true)
 const h=tree?size*(.71+.35*seed):size
 plants.push({x,z,y,h,seed,tree})
 shade(p,p,tree?5:2)
}
