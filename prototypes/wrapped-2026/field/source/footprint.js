import {network} from './network.js'
import * as T from './three.module.js'

// Rasterise signed distances, not colours. A zero crossing can fall between
// pixels. All materials, kerb ribbons, plants and terrain share these edges.
const width=2520,height=3000
export const row=(x,z)=>Math.round(z+1500)*width+Math.round(x+300)
function coverage(polygons,x0=-300,z0=-1500,w=width,h=height){
 const pixels=new Uint8Array(w*h)
 const index=(x,z)=>(z-z0)*w+x-x0
 for(const rings of polygons){
  const scan=new Map(),segments=[]
  for(const ring of rings)for(let i=1;i<ring.length;i++){
   const [a,b]=ring[i-1],[c,d]=ring[i]
   for(let z=Math.ceil(Math.min(b,d));z<Math.max(b,d);z++){
    if(z< -1500||z>=1500)continue
    if(!scan.has(z))scan.set(z,[])
    scan.get(z).push(a+(z-b)*(c-a)/(d-b))
   }
   const n=Math.ceil(Math.hypot(c-a,d-b)/4)
   for(let j=0;j<n;j++)segments.push([a+(c-a)*j/n,b+(d-b)*j/n,(c-a)/n,(d-b)/n])
  }
  for(const [z,cut] of scan){
   cut.sort((a,b)=>a-b)
   for(let j=1;j<cut.length;j+=2){
    const lo=Math.max(-300,Math.ceil(cut[j-1])),hi=Math.min(2220,Math.ceil(cut[j]))
    if(hi>lo)pixels.fill(255,index(lo,z),index(hi,z))
   }
  }
  for(const [x,z,u,v] of segments){
   const len=u*u+v*v
   for(let j=Math.max(-1500,Math.ceil(z+Math.min(0,v)-1.7));j<=Math.min(1499,z+Math.max(0,v)+1.7);j++)
    for(let i=Math.max(-300,Math.ceil(x+Math.min(0,u)-1.7));i<=Math.min(2219,x+Math.max(0,u)+1.7);i++){
     const a=i-x,b=j-z,t=Math.min(1,Math.max(0,(a*u+b*v)/len))
     const q=Math.min(127,Math.round(78*Math.sqrt((a-u*t)**2+(b-v*t)**2)))
     const k=index(i,j),old=pixels[k]
     pixels[k]=old>=128?Math.min(old,128+q):Math.max(old,127-q)
    }
  }
 }
 return pixels
}
const water=coverage(network.water)
export const channel=(x,z)=>water[row(x,z)]/255||0
// Two bytes per metre. The first channel is asphalt. The other distinguishes
// sand, concrete and mulch on either side of its neutral value.
const packed=new Uint8Array(width*height*2)
function fill(polygons,layer){
 const mask=coverage(polygons)
 for(let i=0;i<mask.length;i++){
  const v=mask[i]
  if(!v)continue
  if(layer===0)packed[i*2]=Math.max(packed[i*2],v)
  else if(layer===1)packed[i*2+1]=Math.round(v*.45)
  else if(layer===2&&v>=76)packed[i*2+1]=Math.round(140+v*.45)
 }
}
fill(network.asphalt,0)
fill(network.walk,0)
fill(network.earth,1)
fill(network.concrete,2)
const median=coverage(network.mulch)
export const mulch=(x,z)=>median[row(x,z)]/255||0
export const street=new T.DataTexture(packed,width,height,T.RGFormat)
street.minFilter=street.magFilter=T.LinearFilter;street.needsUpdate=true
export function paved(x,z){
 const k=2*row(x,z)
 return packed[k]>87||packed[k+1]>41
}

// Additional measured or modelled paving must affect the surface, ground
// elevation and planting mask before the terrain is tessellated.
export function addPavement(rings){
 // The edge scan extends 1.7 m either side of a line segment. The two
 // aprons occupy less than a thousandth of the full material texture.
 const pts=rings.flat(),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1])
 const x0=Math.max(-300,Math.floor(Math.min(...xs))-2),z0=Math.max(-1500,Math.floor(Math.min(...zs))-2)
 const w=Math.min(2220,Math.ceil(Math.max(...xs))+3)-x0
 const h=Math.min(1500,Math.ceil(Math.max(...zs))+3)-z0
 if(w<=0||h<=0)return
 const mask=coverage(rings.map(r=>[r]),x0,z0,w,h)
 for(let j=0;j<h;j++){
  const base=2*row(x0,z0+j)
  for(let i=0;i<w;i++){
   const k=base+2*i
   packed[k]=Math.max(packed[k],mask[j*w+i])
  }
 }
 street.needsUpdate=true
}
