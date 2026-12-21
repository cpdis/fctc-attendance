import {sites} from './sites.js'

// All planting, ground and equipment use the same oriented rectangles.
// Query a small spatial index instead of testing every site at every vertex.
const index=new Map()
export const pads=[...sites.play,...sites.courts]
for(const site of pads){
 const [w,d,angle]=site.size,r=Math.hypot(w,d)/2+8
 site.c=Math.cos(angle);site.s=Math.sin(angle)
 for(let i=Math.floor((site.x-r)/50);i<=Math.floor((site.x+r)/50);i++)
  for(let j=Math.floor((site.z-r)/50);j<=Math.floor((site.z+r)/50);j++)index.set(i+j*128,site)
}
export function pad(x,z){return index.get(Math.floor(x/50)+128*Math.floor(z/50))}
export function margin(p,x,z){
 x-=p.x;z-=p.z
 return Math.max(Math.abs(x*p.c-z*p.s)-p.size[0]/2,Math.abs(x*p.s+z*p.c)-p.size[1]/2)
}
const boardwalk=sites.fixtures.find(([type])=>type==='bridge')[1]
export function reserved(x,z,r=1.3){
 const a=pad(x,z)
 if(a&&margin(a,x,z)<r)return true
 if(x>910&&x<1037&&z>976&&z<1070){
  for(let j=1;j<boardwalk.length;j++){
   const [u,v]=boardwalk[j-1],[a,b]=boardwalk[j],dx=a-u,dz=b-v
   const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)))
   if((x-u-t*dx)**2+(z-v-t*dz)**2<(r+1)**2)return true
  }
 }
 return (x-1345.4)**2+(z+608)**2<36||(x-1576.5)**2+(z+298.3)**2<36
}
