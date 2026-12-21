import {grid,bands} from './survey.js'
// Local metres increase east and south. Classify land at its actual position,
// including where the path doubles back or crosses between two water bodies.
const {west,north,width,height,step}=grid
export function sample(x,z,channel=0){
 const u=Math.max(0,Math.min(width-1.01,(x-west)/step))
 const v=Math.max(0,Math.min(height-1.01,(z-north)/step))
 const i=Math.floor(u), j=Math.floor(v), k=2*(i+j*width)
 const a=u-i,b=v-j
 function read(p){
  if(!channel)return bands.charCodeAt(p)
  const value=bands.charCodeAt(p+1)
  return (channel===1?value>>4:value&15)/15
 }
 const l=k+width*2
 return (1-b)*(read(k)*(1-a)+read(k+2)*a)+b*(read(l)*(1-a)+read(l+2)*a)
}
export const vegetation=(x,z)=>sample(x,z,1)
export const water=(x,z)=>sample(x,z,2)
